"""Persistent cover position storage across Home Assistant restarts."""

from __future__ import annotations

import logging
from datetime import datetime, timedelta
from typing import Any, Literal

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)

STORAGE_VERSION = 1
SOURCE_MANUAL = "manual"
SOURCE_AUTOMATION = "automation"
PositionSource = Literal["manual", "automation"]
# Modules that keep "driven down on this evening" on disk; each under its own
# key, "advent" as written by 2.48.2. "open2" keeps a day, not an evening: the
# second opening stage runs once a day, and that has to survive a restart too.
EVENING_KINDS = ("advent", "close2", "no_down", "open2", "burglar_morning")
# Modules that keep one small record per cover on disk.
RECORD_PRIVACY = "privacy"
RECORD_PAUSE_MISSED = "pause_missed"
RECORD_KINDS = (RECORD_PRIVACY, RECORD_PAUSE_MISSED)


def _storage_key(entry_id: str) -> str:
    return f"{DOMAIN}.positions.{entry_id}"


class ShutterPositionStore:
    """JSON store for last known cover positions (per config entry)."""

    def __init__(self, hass: HomeAssistant, entry_id: str) -> None:
        self._hass = hass
        self._entry_id = entry_id
        self._store = Store(hass, STORAGE_VERSION, _storage_key(entry_id))
        self._covers: dict[str, dict[str, Any]] | None = None
        # Was auf der Platte stand, bevor irgendeine Meldung nach dem Start
        # etwas ueberschreibt. Die Wiederherstellung liest *das*, nicht den
        # laufenden Stand.
        self._loaded_snapshot: dict[str, dict[str, Any]] = {}
        self._pending: dict[str, dict[str, Any]] = {}
        # Frostsperre: welche Rollläden sie gerade festhält. Ohne Platte ginge
        # das bei jedem Neustart und jedem Neuladen (Speichern einer Einstellung)
        # verloren: erneute Fahrt auf die Frostposition mitten im Frost, und
        # nach einem Frostende während des Neustarts kein Nachholen.
        self._frost_held: dict[str, dict[str, Any]] = {}
        # Welche Rollläden an welchem Abend schon runtergefahren sind, je
        # Modul (Adventszeit, zweite Schließstufe). "Abends gefahren" lebt sonst
        # nur im Speicher (covers_driven_down) - nach einem Neustart kam dann
        # nichts mehr nach (MartyBr, simon42 #291).
        self._evenings: dict[str, dict[str, str]] = {k: {} for k in EVENING_KINDS}
        # Laufender Sichtschutz (Claus, simon42 #300) und während einer
        # Handfahrt-Pause zurückgehaltene Fahrten: beides ginge mit jedem
        # Neustart und jedem Speichern im Panel verloren.
        self._records: dict[str, dict[str, dict[str, Any]]] = {k: {} for k in RECORD_KINDS}

    async def async_load(self) -> dict[str, dict[str, Any]]:
        """Load all cover records from disk."""
        if self._covers is not None:
            return self._covers
        raw = await self._store.async_load()
        if not isinstance(raw, dict):
            self._covers = {}
            self._pending = {}
            self._frost_held = {}
            self._evenings = {k: {} for k in EVENING_KINDS}
            self._records = {k: {} for k in RECORD_KINDS}
        else:
            covers = raw.get("covers")
            self._covers = covers if isinstance(covers, dict) else {}
            self._loaded_snapshot = {
                cid: dict(rec)
                for cid, rec in self._covers.items()
                if isinstance(rec, dict)
            }
            pending = raw.get("pending")
            self._pending = pending if isinstance(pending, dict) else {}
            frost = raw.get("frost_held")
            self._frost_held = frost if isinstance(frost, dict) else {}
            for kind in EVENING_KINDS:
                evenings = raw.get(kind)
                self._evenings[kind] = evenings if isinstance(evenings, dict) else {}
            for kind in RECORD_KINDS:
                records = raw.get(kind)
                self._records[kind] = records if isinstance(records, dict) else {}
        return self._covers

    async def async_save(self) -> None:
        """Persist current in-memory covers to disk."""
        if self._covers is None:
            return
        await self._store.async_save(
            {
                "covers": self._covers,
                "pending": self._pending,
                "frost_held": self._frost_held,
                **self._evenings,
                **self._records,
            }
        )

    async def async_set_pending(
        self,
        cover_entity_id: str,
        position: float | None,
        tilt: float | None,
        reason: str,
    ) -> None:
        """Remember a drive that waits for the window to close.

        Only the plain values are persisted, never the shutter configuration
        that came with it – that is reloaded from the options anyway, and a
        stale copy on disk would be the more dangerous of the two.
        """
        await self.async_load()
        self._pending[cover_entity_id] = {
            "position": None if position is None else float(position),
            "tilt": None if tilt is None else float(tilt),
            "reason": str(reason),
            "saved": datetime.now().astimezone().isoformat(),
        }
        await self.async_save()

    async def async_clear_pending(self, cover_entity_id: str) -> None:
        """Drop a remembered drive, because it ran or is no longer wanted."""
        await self.async_load()
        if self._pending.pop(cover_entity_id, None) is not None:
            await self.async_save()

    async def async_set_frost_held(self, cover_entity_id: str, ref: float | None) -> None:
        """Remember that the frost lock holds this cover, and where it stood."""
        await self.async_load()
        self._frost_held[cover_entity_id] = {
            "ref": None if ref is None else float(ref),
        }
        await self.async_save()

    async def async_clear_frost_held(self, cover_entity_id: str) -> None:
        await self.async_load()
        if self._frost_held.pop(cover_entity_id, None) is not None:
            await self.async_save()

    async def async_get_frost_held(self) -> dict[str, dict[str, Any]]:
        await self.async_load()
        return {
            cid: dict(rec) for cid, rec in self._frost_held.items() if isinstance(rec, dict)
        }

    async def async_set_evening(self, kind: str, cover_entity_id: str, evening: str) -> None:
        """Remember that this cover was driven down on this evening."""
        await self.async_load()
        if self._evenings[kind].get(cover_entity_id) != evening:
            self._evenings[kind][cover_entity_id] = evening
            await self.async_save()

    async def async_clear_evening(self, kind: str, cover_entity_id: str) -> None:
        await self.async_load()
        if self._evenings[kind].pop(cover_entity_id, None) is not None:
            await self.async_save()

    async def async_get_evenings(self, kind: str) -> dict[str, str]:
        await self.async_load()
        return {cid: str(ev) for cid, ev in self._evenings[kind].items()}

    async def async_set_record(
        self, kind: str, cover_entity_id: str, record: dict[str, Any] | None
    ) -> None:
        """Keep one module's record for this cover; None drops it."""
        await self.async_load()
        records = self._records[kind]
        if records.get(cover_entity_id) == record:
            return
        if record is None:
            records.pop(cover_entity_id, None)
        else:
            records[cover_entity_id] = dict(record)
        await self.async_save()

    async def async_get_records(self, kind: str) -> dict[str, dict[str, Any]]:
        await self.async_load()
        return {
            cid: dict(rec)
            for cid, rec in self._records[kind].items()
            if isinstance(rec, dict)
        }

    async def async_get_pending(self, max_age_hours: float) -> dict[str, dict[str, Any]]:
        """Return remembered drives that are still worth running.

        A catch-up from days ago says nothing about what the shutters should do
        now, so anything older is dropped instead of surprising someone with a
        movement after a long absence.
        """
        await self.async_load()
        cutoff = datetime.now().astimezone() - timedelta(hours=max_age_hours)
        fresh: dict[str, dict[str, Any]] = {}
        dropped = False
        for cover, rec in list(self._pending.items()):
            if not isinstance(rec, dict):
                dropped = True
                continue
            try:
                saved = datetime.fromisoformat(str(rec.get("saved")))
            except (TypeError, ValueError):
                dropped = True
                continue
            if saved < cutoff:
                _LOGGER.info(
                    "Discarding stale catch-up drive for %s (saved %s)", cover, saved
                )
                dropped = True
                continue
            fresh[cover] = rec
        if dropped:
            self._pending = fresh
            await self.async_save()
        return dict(fresh)

    async def async_set_position(
        self,
        cover_entity_id: str,
        position: float,
        source: PositionSource,
    ) -> None:
        """Update one cover and persist."""
        covers = await self.async_load()
        covers[cover_entity_id] = {
            "position": float(position),
            "source": source,
            # Home Assistant's zone, not the container's: "daily" compares dates.
            "updated": dt_util.now().isoformat(),
        }
        await self.async_save()

    def get_loaded_snapshot(self) -> dict[str, dict[str, Any]]:
        """Records as they were on disk when the store was first loaded."""
        return {cid: dict(rec) for cid, rec in self._loaded_snapshot.items()}

    def get_record(self, cover_entity_id: str) -> dict[str, Any] | None:
        """Return stored record if loaded."""
        if self._covers is None:
            return None
        rec = self._covers.get(cover_entity_id)
        return rec if isinstance(rec, dict) else None

    @callback
    def get_position_sync(self, cover_entity_id: str) -> float | None:
        """Return stored position without async load (after async_load was called)."""
        rec = self.get_record(cover_entity_id)
        if not rec:
            return None
        try:
            return float(rec["position"])
        except (TypeError, ValueError, KeyError):
            return None

    @callback
    def get_source_sync(self, cover_entity_id: str) -> str | None:
        rec = self.get_record(cover_entity_id)
        if not rec:
            return None
        return str(rec.get("source") or "")


def get_position_store(hass: HomeAssistant, entry_id: str) -> ShutterPositionStore:
    """Return or create the position store for a config entry."""
    domain_data = hass.data.setdefault(DOMAIN, {})
    entry_data = domain_data.setdefault(entry_id, {})
    store = entry_data.get("position_store")
    if store is None:
        store = ShutterPositionStore(hass, entry_id)
        entry_data["position_store"] = store
    return store


class EveningMemory:
    """"Driven down this evening" for one module, mirrored to disk.

    covers_driven_down is memory only, and the scheduler does not repeat a
    passed evening drive after a restart. A module that finishes the evening
    later (Advent, second closing stage) would then wait for an evening drive
    that already happened. Only tonight's evening is kept: a marker from
    yesterday says nothing about now.
    """

    def __init__(self, hass: HomeAssistant, store: ShutterPositionStore, kind: str, on_disk: dict[str, str]) -> None:
        self._hass = hass
        self._store = store
        self._kind = kind
        self._on_disk = on_disk

    @classmethod
    async def async_load(cls, hass: HomeAssistant, entry_id: str, kind: str, tonight: str) -> EveningMemory:
        store = get_position_store(hass, entry_id)
        on_disk = await store.async_get_evenings(kind)
        for cover in [c for c, ev in on_disk.items() if ev != tonight]:
            on_disk.pop(cover)
            await store.async_clear_evening(kind, cover)
        return cls(hass, store, kind, on_disk)

    def covers(self) -> set[str]:
        """The covers that were down tonight before the restart."""
        return set(self._on_disk)

    @callback
    def remember(self, cover: str, evening: str | None) -> None:
        """Mirror one cover to disk; writes only on a change."""
        if self._on_disk.get(cover) == evening:
            return
        if evening is None:
            self._on_disk.pop(cover, None)
            self._hass.async_create_task(self._store.async_clear_evening(self._kind, cover))
        else:
            self._on_disk[cover] = evening
            self._hass.async_create_task(self._store.async_set_evening(self._kind, cover, evening))
