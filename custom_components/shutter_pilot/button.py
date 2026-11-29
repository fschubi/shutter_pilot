"""Button to acknowledge the emergency open."""

from __future__ import annotations

from homeassistant.components.button import ButtonEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .emergency import async_reset_emergency


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Set up the Shutter Pilot buttons for a config entry."""
    async_add_entities([ShutterPilotEmergencyResetButton(entry)])


class ShutterPilotEmergencyResetButton(ButtonEntity):
    """Acknowledges only, for a dashboard where a toggle is one tap too many.

    The press is refused while a trigger still reports, like the switch.
    Forcing stays with the service and the panel, which both ask for it.
    """

    _attr_has_entity_name = False
    _attr_icon = "mdi:alarm-light-off"

    def __init__(self, entry: ConfigEntry) -> None:
        self._entry = entry
        self._attr_name = "Shutter Pilot Notfallöffnung quittieren"
        self._attr_unique_id = f"{entry.entry_id}_emergency_reset"

    async def async_press(self) -> None:
        await async_reset_emergency(self.hass, self._entry)
