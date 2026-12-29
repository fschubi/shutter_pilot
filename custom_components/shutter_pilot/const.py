"""Constants for Shutter Pilot integration."""

DOMAIN = "shutter_pilot"

# Bus events
EVENT_COVER_MOVED = "shutter_pilot_cover_moved"

# Config entry keys
CONF_SHUTTERS = "shutters"

# Areas (dynamic groups)
CONF_AREAS = "areas"
CONF_AREA_ID = "id"
CONF_AREA_NAME = "name"
CONF_AREA_MODE = "mode"  # "time" | "brightness" | "sun" | "none"

AREA_MODE_TIME = "time"
AREA_MODE_BRIGHTNESS = "brightness"
AREA_MODE_SUN = "sun"
# No schedule at all: the area drives nothing by clock or lux, it only carries
# shading (and ventilation, which never asked about the mode). Every drive path
# filters *positively* on its own mode, so this one needs no handling there –
# but get_next_action() must, or an unknown mode falls through to the time-mode
# branch and reports times that will never be driven.
AREA_MODE_NONE = "none"
AREA_MODES = [AREA_MODE_TIME, AREA_MODE_BRIGHTNESS, AREA_MODE_SUN, AREA_MODE_NONE]

# Per-area common settings
CONF_AREA_DRIVE_DELAY = "drive_delay"  # seconds between shutters in this area
DEFAULT_AREA_DRIVE_DELAY = 10

# Per-area automation enable (optional switch entity id created by integration)
CONF_AREA_AUTO_ENTITY_ID = "auto_entity_id"

# Shutter config keys
CONF_COVER_ENTITY_ID = "cover_entity_id"
CONF_NAME = "name"
# Per-shutter automation enable. Third level below the master switch and the
# per-area switch: a defective shutter stays put while the rest of its area
# keeps running, and its configuration survives. A missing value means "on" –
# otherwise every existing installation would stand still after an update.
# Manual actions (services, dashboard buttons) are not affected.
CONF_SHUTTER_AUTOMATION_ENABLED = "automation_enabled"
CONF_SHUTTER_AUTO_ENTITY_ID = "shutter_auto_entity_id"
CONF_WINDOW_ENTITY_ID = "window_entity_id"
# Double-casement windows have one contact per leaf, and neither of them alone
# answers "is this window open". A second contact is ORed onto the first: the
# most-open of the two wins, so one opened leaf keeps the lock protection and
# the catch-up drive in force. Both read the same open/tilted vocabulary –
# two leaves of one window are the same hardware twice.
CONF_WINDOW_ENTITY_ID_2 = "window_entity_id_2"
CONF_WINDOW_OPEN_STATE = "window_open_state"
CONF_WINDOW_TILTED_STATE = "window_tilted_state"
# Optional second contact that only reports the tilted state. Some window
# sensors expose "open" and "tilted" as two separate entities instead of one
# entity with three states.
CONF_WINDOW_TILTED_ENTITY_ID = "window_tilted_entity_id"
CONF_WINDOW_TILTED_ENTITY_STATE = "window_tilted_entity_state"
DEFAULT_WINDOW_TILTED_ENTITY_STATE = "on"
CONF_POSITION_WHEN_WINDOW_OPEN = "position_when_window_open"
CONF_POSITION_WHEN_WINDOW_TILTED = "position_when_window_tilted"
# One-way radio covers (Somfy RTS and relatives) never report a position.
# In blind mode Shutter Pilot reasons with the position it last sent instead,
# so window triggers and ventilation work there too – they would otherwise
# bail out the moment they cannot read the cover.
CONF_BLIND_DRIVE = "blind_drive"
CONF_LOCK_PROTECTION = "lock_protection"
CONF_MIN_POSITION_WHEN_OPEN = "min_position_when_open"

# Turning the handle from "tilted" to "open" drags the contact through
# "closed" for a moment. Without a wait the shutter drives back right away and
# never reaches the open position. Seconds, 0 disables the wait.
CONF_WINDOW_CLOSE_DEBOUNCE = "window_close_debounce"
DEFAULT_WINDOW_CLOSE_DEBOUNCE = 5
MAX_WINDOW_CLOSE_DEBOUNCE = 30

# The opposite direction: how long a window has to stay "open" or "tilted"
# before the shutter reacts. Some sensors report the two states one after the
# other, with a delay (tilted first, open a moment later, or the other way
# round). Without a wait the shutter drives to the first position it hears of
# and then right on to the second. After the wait the contact is read again and
# the shutter drives once, to what the window really is. Seconds, 0 disables
# the wait, which is exactly the behaviour from before this setting existed.
CONF_WINDOW_OPEN_DELAY = "window_open_delay"
DEFAULT_WINDOW_OPEN_DELAY = 0
MAX_WINDOW_OPEN_DELAY = 60

# Minutes before the next scheduled opening within which a closing window does
# not bring the shutter back down. Someone who airs the bathroom at half past
# six has no use for a shutter that closes again for the fifteen minutes until
# sunrise (Horst, #233). 0 = off, so nobody's behaviour changes by updating.
CONF_WINDOW_KEEP_OPEN_MINUTES = "window_keep_open_minutes"
DEFAULT_WINDOW_KEEP_OPEN_MINUTES = 0
MAX_WINDOW_KEEP_OPEN_MINUTES = 240

# Minutes the shutter waits after the window closed before it drives back.
# The debounce above answers "was that really closed?" and tops out at half a
# minute; this answers "I'll be right back": whoever steps out on a winter
# evening pulls the door shut behind them and stood in front of a closed
# shutter thirty seconds later (heinzel, #252). Added on top of the debounce,
# re-opening the door starts the wait afresh. 0 = off.
CONF_WINDOW_CLOSE_DELAY_MINUTES = "window_close_delay_minutes"
DEFAULT_WINDOW_CLOSE_DELAY_MINUTES = 0
MAX_WINDOW_CLOSE_DELAY_MINUTES = 120

# Drive to the ventilation position at the scheduled closing time even though
# the window is still open, and catch the full drive up afterwards. Without it
# a shutter with drive_after_close does *nothing* at all in that situation –
# reported as "the shutter did not move, not even to the tilted position".
# Off by default: it moves shutters in installations that are happy as they are.
CONF_WINDOW_VENT_WHILE_OPEN = "window_vent_while_open"

# The third stop of a one-way radio drive. Somfy RTS and relatives know up,
# down and "My" – a position the motor was taught once. Home Assistant exposes
# it as a button (Overkiz) or as a scene/script; pressing it is the only way to
# reach anything between the two end stops on such a drive, where every other
# target degenerates into open_cover or close_cover.
CONF_MY_POSITION_ENTITY = "my_position_entity"
CONF_MY_POSITION_PCT = "my_position_pct"
DEFAULT_MY_POSITION_PCT = 50
# How far a target may sit from the taught position and still be driven as
# "My". Wide on purpose: the taught position is a guess to a few percent
# anyway, and the alternative is the full end stop.
MY_POSITION_TOLERANCE_PCT = 15
CONF_AREA_UP_ID = "area_up_id"
CONF_AREA_DOWN_ID = "area_down_id"
CONF_POSITION_OPEN = "position_open"
CONF_POSITION_CLOSED = "position_closed"
CONF_POSITION_SUN_PROTECT = "position_sun_protect"
# Second shading position, switched by its own condition slot. Asked for as
# "a deeper position when it is really hot" – the same shape as the
# alternative closing position, so it reads through resolve_shade_role()
# exactly the way resolve_close_role() reads position_closed_alt.
CONF_POSITION_SUN_PROTECT_ALT = "position_sun_protect_alt"
# Optional entity that dictates the shading position instead of the two fixed
# ones. A number helper or a template sensor lets the position follow anything
# the user can compute – outside temperature, a slider, a scene. Wins over
# both fixed positions; an unreadable or out-of-range value falls back to them,
# because a shading run that stops because a helper blinked is worse than one
# that uses yesterday's number.
CONF_POSITION_SUN_PROTECT_ENTITY = "position_sun_protect_entity"
# Take this shutter out of the shading, without taking it out of the schedule.
# The per-shutter automation switch cannot do this: it stops every drive, so
# a window that must not be shaded also stops opening in the morning. Missing
# means "takes part" – anything else would silently disable shading for every
# existing installation.
CONF_SHADING_ENABLED = "shading_enabled"

# Slat/tilt angles per shutter (venetian blinds). Disabled unless tilt_enabled.
CONF_TILT_ENABLED = "tilt_enabled"
CONF_TILT_OPEN = "tilt_open"
CONF_TILT_CLOSED = "tilt_closed"
CONF_TILT_SUN_PROTECT = "tilt_sun_protect"
DEFAULT_TILT_OPEN = 100
DEFAULT_TILT_CLOSED = 0
DEFAULT_TILT_SUN_PROTECT = 30

# "Unchanged" per state (2.26.0). A venetian blind that stays down all day and
# is steered by its slats needs to say "leave the height alone" or "leave the
# angle alone" for a state, which a number cannot express: an empty slider
# field means "use the default", not "do not move". All off by default, so a
# stored configuration reads exactly as before. Only the three base roles; the
# alternative closing and shading positions carry numbers of their own.
CONF_KEEP_POSITION_OPEN = "keep_position_open"
CONF_KEEP_POSITION_CLOSED = "keep_position_closed"
CONF_KEEP_POSITION_SUN_PROTECT = "keep_position_sun_protect"
CONF_KEEP_TILT_OPEN = "keep_tilt_open"
CONF_KEEP_TILT_CLOSED = "keep_tilt_closed"
CONF_KEEP_TILT_SUN_PROTECT = "keep_tilt_sun_protect"
# Many KNX actuators reset the slat angle after a height drive, so an angle
# sent together with the height is lost. With this the angle is only sent once
# the height has been reached. Off by default.
CONF_TILT_AFTER_POSITION = "tilt_after_position"
TILT_WAIT_TOLERANCE_PCT = 3.0
TILT_WAIT_POLL_SEC = 2.0
TILT_WAIT_MAX_SEC = 180.0

# Roles used to resolve position/tilt for a shutter
ROLE_OPEN = "open"
ROLE_CLOSED = "closed"
ROLE_SUN_PROTECT = "sun_protect"
# Ventilation reuses the position configured for a tilted window, so it needs
# no extra config key – it just makes that position reachable on purpose.
ROLE_VENTILATION = "ventilation"
# Partial close, used when the area's close condition is met.
ROLE_CLOSED_ALT = "closed_alt"
# Partial close against frost. Wins over closed_alt: protection beats comfort.
ROLE_CLOSED_FROST = "closed_frost"
# Frostschutz beim Oeffnen (MartyBr, simon42 #268): morgens bei Frost nicht
# bis in den Kasten, wo der Panzer bei Schnee festfrieren kann.
ROLE_OPEN_FROST = "open_frost"
# Second shading position, used while the area's own sp_alt condition holds.
ROLE_SUN_PROTECT_ALT = "sun_protect_alt"

# Mehrstufiger Sonnenschutz (Stufe 5, Claus #172): bis zu drei Stufen ueber der
# normalen Beschattung. Die Bedingung steht je Stufe am Bereich (Slot sp_l<n>),
# Position und Lamellen je Stufe am Rollladen - dasselbe Paar wie sp_alt. Eine
# hoehere Stufe gewinnt gegen eine niedrigere; sie gewinnt auch gegen sp_alt.
SHADE_LEVELS = (1, 2, 3)
ROLE_SUN_PROTECT_LEVELS = tuple(f"sun_protect_l{n}" for n in SHADE_LEVELS)
SHADE_LEVEL_CONDITION_SLOTS = tuple(f"sp_l{n}" for n in SHADE_LEVELS)
CONF_POSITION_SUN_PROTECT_LEVELS = tuple(f"position_sun_protect_l{n}" for n in SHADE_LEVELS)
CONF_TILT_SUN_PROTECT_LEVELS = tuple(f"tilt_sun_protect_l{n}" for n in SHADE_LEVELS)
CONF_KEEP_POSITION_SUN_PROTECT_LEVELS = tuple(
    f"keep_position_sun_protect_l{n}" for n in SHADE_LEVELS
)
CONF_KEEP_TILT_SUN_PROTECT_LEVELS = tuple(
    f"keep_tilt_sun_protect_l{n}" for n in SHADE_LEVELS
)
# Sichtschutz (Stufe 6, Claus #172): eine Entitaet (Badbelegung, Licht) stellt
# den Rollladen auf eine eigene Position und Lamellen, solange sie "an" ist.
# Hat Vorrang vor Morgenfahrt, Beschattung und Lueften; das Zufahren am Abend
# laeuft weiter. Opt-in je Rollladen.
ROLE_PRIVACY = "privacy"
ROLE_PRIVACY_SUN = "privacy_sun"
ROLE_PRIVACY2 = "privacy2"
# Einbruchschutz (Olli, simon42 #313): Haustuer abgeschlossen und dunkel - die
# angehakten Rolllaeden schliessen frueher als der Zeitplan. Hoechste Stufe des
# Sichtschutzes, die Entscheidung faellt in burglar.py. Schloss, Dunkelheit,
# Wartezeit und Zusatzbedingungen gelten fuers ganze Haus, je Rollladen steht
# nur der Haken und die Position.
ROLE_BURGLAR = "burglar"
CONF_BURGLAR_LOCK_ENTITY = "burglar_lock_entity"
CONF_BURGLAR_LOCK_INVERT = "burglar_lock_invert"
CONF_BURGLAR_ELEVATION = "burglar_elevation"
DEFAULT_BURGLAR_ELEVATION = 0
CONF_BURGLAR_DELAY = "burglar_delay"  # Minuten, gilt in beide Richtungen
DEFAULT_BURGLAR_DELAY = 2
# Morgens mit der Hochfahrt enden statt erst bei Tageslicht (CDSystem1283,
# simon42 #326).
CONF_BURGLAR_END_WITH_UP = "burglar_end_with_up"
# {cover: Tag} der letzten Hochfahrt am Vormittag, neben dem Entry.
BURGLAR_MORNING_KEY = "shutter_pilot_burglar_morning"
CONF_BURGLAR_GUARD = "burglar_guard"
CONF_POSITION_BURGLAR = "position_burglar"
CONF_TILT_BURGLAR = "tilt_burglar"
DEFAULT_POSITION_BURGLAR = 0
DEFAULT_TILT_BURGLAR = 0
BURGLAR_CONDITION_SLOTS = ("burglar_a", "burglar_b")
# Neben hass.data[DOMAIN], nicht darin: ein Speichern im Panel laedt den Entry
# neu, und die Wartezeit soll dabei nicht von vorn beginnen.
BURGLAR_DATA_KEY = "shutter_pilot_burglar"
ROLE_OPEN_STAGE2 = "open_stage2"
CONF_OPEN_STAGE2 = "open_stage2"
CONF_OPEN_STAGE2_TIME = "open_stage2_time"
CONF_OPEN_STAGE2_ENTITY = "open_stage2_entity"
CONF_POSITION_OPEN_STAGE2 = "position_open_stage2"
CONF_TILT_OPEN_STAGE2 = "tilt_open_stage2"
CONF_KEEP_POSITION_OPEN_STAGE2 = "keep_position_open_stage2"
CONF_KEEP_TILT_OPEN_STAGE2 = "keep_tilt_open_stage2"
DEFAULT_OPEN_STAGE2_TIME = "10:00"
# Zweite Schliessstufe (Claus, simon42 #267): das Gegenstueck. Die Abendfahrt
# bleibt wie eingestellt (z. B. Lamellen 80), wenn es draussen ganz dunkel ist
# - optional ab einer Uhrzeit oder unter einer Bedingung - faehrt der Rollladen
# einmal je Nacht in eine zweite Stellung (z. B. Lamellen 60).
ROLE_CLOSED_STAGE2 = "closed_stage2"
CONF_CLOSE_STAGE2 = "close_stage2"
CONF_CLOSE_STAGE2_LUX_ENTITY = "close_stage2_lux_entity"
CONF_CLOSE_STAGE2_LUX = "close_stage2_lux"
CONF_CLOSE_STAGE2_MINUTES = "close_stage2_minutes"
CONF_CLOSE_STAGE2_TIME = "close_stage2_time"
CONF_CLOSE_STAGE2_ENTITY = "close_stage2_entity"
CONF_POSITION_CLOSED_STAGE2 = "position_closed_stage2"
CONF_TILT_CLOSED_STAGE2 = "tilt_closed_stage2"
CONF_KEEP_POSITION_CLOSED_STAGE2 = "keep_position_closed_stage2"
CONF_KEEP_TILT_CLOSED_STAGE2 = "keep_tilt_closed_stage2"
DEFAULT_CLOSE_STAGE2_LUX = 2
DEFAULT_CLOSE_STAGE2_MINUTES = 5
# Adventszeit (2.48.0, eurofinder simon42 #286, nach ASC_Adv aus FHEM). Der
# Bereich sagt, wann (Zeitraum, spaete Uhrzeit, Ausloeser), der Rollladen, ob er
# mitmacht und wie weit - dieselbe Teilung wie bei closed_alt. Abends faehrt er
# erst auf die Adventsstellung (oder gar nicht), spaeter ganz zu. Die Rollen
# beginnen mit "closed", damit der Aussperrschutz sie wie jedes Schliessen
# behandelt.
ROLE_ADVENT = "closed_advent"
ROLE_ADVENT_STAY = "closed_advent_stay"
CONF_AREA_ADVENT = "advent"
# Leer = 1. Advent, jedes Jahr neu berechnet; sonst "MM-DD".
CONF_AREA_ADVENT_FROM = "advent_from"
CONF_AREA_ADVENT_TO = "advent_to"
DEFAULT_ADVENT_TO = "01-06"
# "position" = Adventsstellung, "stay" = abends gar nicht fahren.
CONF_AREA_ADVENT_EVENING = "advent_evening"
ADVENT_EVENING_POSITION = "position"
ADVENT_EVENING_STAY = "stay"
CONF_AREA_ADVENT_TIME = "advent_close_time"
CONF_AREA_ADVENT_TIME_WE = "advent_close_time_we"
CONF_AREA_ADVENT_ENTITY = "advent_close_entity"
CONF_AREA_ADVENT_INVERT = "advent_close_invert"
# Entitaet, die statt des Datums sagt, ob Adventszeit ist (elektrikpe2,
# simon42 #323). Schalter/Kalender: an. Text: die Woerter unten, sonst die
# ueblichen. Nicht lesbar = es gilt das Datum.
CONF_AREA_ADVENT_SEASON_ENTITY = "advent_season_entity"
CONF_AREA_ADVENT_SEASON_STATES = "advent_season_states"
# Je Bereich der Abend, der als Adventsabend begonnen hat. Neben dem Entry,
# damit er ein Speichern im Panel uebersteht.
ADVENT_DATA_KEY = f"{DOMAIN}_advent_evening"
CONF_ADVENT = "advent"
CONF_POSITION_ADVENT = "position_advent"
CONF_TILT_ADVENT = "tilt_advent"
CONF_KEEP_POSITION_ADVENT = "keep_position_advent"
CONF_KEEP_TILT_ADVENT = "keep_tilt_advent"
DEFAULT_POSITION_ADVENT = 50
# Insektenschutz (Claus, simon42 #267): Wespen nisten in Raffstore-Kaesten,
# die lange nicht ganz hochfahren. Einmal am Tag kurz bis zum echten oberen
# Anschlag und zurueck - in einem Zeitfenster, optional nur ab einer
# Mindesttemperatur (Wespensaison) und unter einer Bedingung (niemand da).
CONF_INSECT_GUARD = "insect_guard"
CONF_INSECT_GUARD_FROM = "insect_guard_from"
CONF_INSECT_GUARD_TO = "insect_guard_to"
CONF_INSECT_GUARD_ENTITY = "insect_guard_entity"
# Drive only while that entity says "off" - for a "do not open" helper.
CONF_INSECT_GUARD_INVERT = "insect_guard_invert"
CONF_INSECT_GUARD_TEMP_ENTITY = "insect_guard_temp_entity"
CONF_INSECT_GUARD_TEMP_MIN = "insect_guard_temp_min"
DEFAULT_INSECT_GUARD_FROM = "11:00"
DEFAULT_INSECT_GUARD_TO = "16:00"
DEFAULT_INSECT_GUARD_TEMP_MIN = 15
CONF_PRIVACY_SUN = "privacy_sun"
CONF_POSITION_PRIVACY_SUN = "position_privacy_sun"
CONF_TILT_PRIVACY_SUN = "tilt_privacy_sun"
CONF_KEEP_POSITION_PRIVACY_SUN = "keep_position_privacy_sun"
CONF_KEEP_TILT_PRIVACY_SUN = "keep_tilt_privacy_sun"
DEFAULT_TILT_PRIVACY_SUN = 0
CONF_PRIVACY_ENTITY = "privacy_entity"
CONF_PRIVACY_INVERT = "privacy_invert"
CONF_POSITION_PRIVACY = "position_privacy"
CONF_TILT_PRIVACY = "tilt_privacy"
CONF_KEEP_POSITION_PRIVACY = "keep_position_privacy"
CONF_KEEP_TILT_PRIVACY = "keep_tilt_privacy"
DEFAULT_POSITION_PRIVACY = 30
DEFAULT_TILT_PRIVACY = 50
# Second privacy stage (Claus, simon42 #276): light on closes only the slats,
# bathing takes the blind all the way down. Its own entity, outranks the first.
CONF_PRIVACY2_ENTITY = "privacy2_entity"
CONF_PRIVACY2_INVERT = "privacy2_invert"
CONF_POSITION_PRIVACY2 = "position_privacy2"
CONF_TILT_PRIVACY2 = "tilt_privacy2"
CONF_KEEP_POSITION_PRIVACY2 = "keep_position_privacy2"
CONF_KEEP_TILT_PRIVACY2 = "keep_tilt_privacy2"
DEFAULT_POSITION_PRIVACY2 = 0
DEFAULT_TILT_PRIVACY2 = 0
# Referenzfahrt (Stufe 7): ein Raffstore verliert ueber Monate den Bezug zwischen
# gezaehlter und echter Position und Lamellenwinkel. Opt-in je Rollladen: in
# festem Abstand einmal auf die konfigurierte "auf"- und "zu"-Position und
# zurueck, nachts. Vorgabe aus.
CONF_REFERENCE_RUN = "reference_run"
CONF_REFERENCE_RUN_DAYS = "reference_run_days"
CONF_REFERENCE_RUN_TIME = "reference_run_time"
CONF_REFERENCE_RUN_WEEKDAY = "reference_run_weekday"
CONF_REFERENCE_RUN_MONTHDAY = "reference_run_monthday"
CONF_REFERENCE_RUN_FULL = "reference_run_full"
DEFAULT_REFERENCE_RUN_DAYS = 30
DEFAULT_REFERENCE_RUN_TIME = "03:00"
MAX_REFERENCE_RUN_DAYS = 365
# Haltezeit einer Stufe in Minuten, wenn ihre Bedingung wegfaellt und eine
# niedrigere gilt (Wolken bei 2.000 lx). 0 = sofort wie bei sp_alt.
CONF_AREA_SHADE_LEVEL_HOLD = "shade_level_hold"
DEFAULT_AREA_SHADE_LEVEL_HOLD = 0

# Drive after close: wenn Zeit zum Schließen, Fenster aber offen -> merken, bei Fenster zu fahren
CONF_DRIVE_AFTER_CLOSE = "drive_after_close"

# Wie drive_after_close, aber fuer die Hochfahrt (Zeit, Helligkeit). Eigener
# Haken statt Erweiterung des vorhandenen: wer drive_after_close schon gesetzt
# hat, faehrt morgens bei offenem Fenster heute hoch und soll das weiter tun.
# Gedacht fuer Raffstores, bei denen "auf" und "zu" dieselbe Position haben und
# die Hochfahrt den Behang vor eine offene Tuer faehrt. Vorgabe: aus.
CONF_DRIVE_AFTER_CLOSE_UP = "drive_after_close_up"

# Ob der Fensterkontakt den Rollladen selbst faehrt (Lueftungs-/Kipp-Position,
# Aussperrschutz-Klemme). Aus: der Kontakt dient nur als Riegel fuer die
# Automatik (Nachholfahrt), er bewegt nichts. Vorgabe: an, wie bisher.
CONF_WINDOW_REACT = "window_react"
DEFAULT_WINDOW_REACT = True
# Sperr-Entitaet beendet: die zurueckgehaltene Fenster-Rueckfahrt nachholen
# (Claus, #222). Nur wirksam mit Sperr-Entitaet, also ohne Auswirkung auf
# alle, die keine hinterlegt haben.
# Handverstellung nur der Lamellen erkennen (Stufe 4, Claus #172). Opt-in:
# KNX-Aktoren melden nach einer Fahrt kurz falsche Winkel, ohne Haken bleibt der
# Tracker so blind fuer Winkel wie bisher.
CONF_TILT_HAND_DETECT = "tilt_hand_detect"
CONF_LOCK_REPLAY = "lock_replay_restore"
DEFAULT_LOCK_REPLAY = True

# Per-area schedule: time mode (weekday = default, weekend = optional override)
CONF_AREA_TIME_UP = "time_up"  # HH:MM weekday
CONF_AREA_TIME_DOWN = "time_down"  # HH:MM weekday
CONF_AREA_TIME_WE_UP = "time_we_up"  # HH:MM weekend (falls back to time_up)
CONF_AREA_TIME_WE_DOWN = "time_we_down"  # HH:MM weekend (falls back to time_down)

# Per-area schedule: sun mode
CONF_AREA_SUNRISE_OFFSET = "sunrise_offset"  # minutes
CONF_AREA_SUNSET_OFFSET = "sunset_offset"  # minutes
DEFAULT_AREA_SUNRISE_OFFSET = 0
DEFAULT_AREA_SUNSET_OFFSET = 0
# Sun mode by elevation instead of sunrise/sunset plus offset (GitHub #27):
# "open at 0 degrees, close at -6". Off by default; the offsets then rest.
CONF_AREA_SUN_BY_ELEVATION = "sun_by_elevation"
CONF_AREA_SUN_UP_ELEVATION = "sun_up_elevation"
CONF_AREA_SUN_DOWN_ELEVATION = "sun_down_elevation"
DEFAULT_AREA_SUN_UP_ELEVATION = 0.0
DEFAULT_AREA_SUN_DOWN_ELEVATION = -6.0

# Per-area brightness mode config
CONF_AREA_BRIGHTNESS_SENSOR = "brightness_sensor"
CONF_AREA_BRIGHTNESS_DOWN_THRESHOLD = "lux_down"
CONF_AREA_BRIGHTNESS_UP_THRESHOLD = "lux_up"
# Minutes the lux value has to stay beyond a threshold before the drive runs.
# 0 keeps the old behaviour: the first reading past the threshold drives. A
# single stray reading (a weather station rebooting, a radio hiccup reporting
# 0 lx) then closes the whole house in broad daylight – bjoerg, 15:12 at
# 21 000 lx.
CONF_AREA_LUX_HOLD = "lux_hold"
DEFAULT_AREA_LUX_HOLD = 0
MAX_AREA_LUX_HOLD = 60

# Brightness allowed time windows (week + weekend, each with from/to)
CONF_AREA_W_UP_FROM = "w_up_from"
CONF_AREA_W_UP_TO = "w_up_to"
CONF_AREA_W_DOWN_FROM = "w_down_from"
CONF_AREA_W_DOWN_TO = "w_down_to"
CONF_AREA_WE_UP_FROM = "we_up_from"
CONF_AREA_WE_UP_TO = "we_up_to"
CONF_AREA_WE_DOWN_FROM = "we_down_from"
CONF_AREA_WE_DOWN_TO = "we_down_to"

# Extra sun-relative bounds on top of the clock windows above. A thunderstorm
# in the afternoon drives the lux below the threshold, and without this the
# shutters closed in broad daylight. "No earlier than sunset minus 60 minutes"
# is what the clock windows cannot express, because sunset moves all year.
# Offsets are in minutes; None/empty means the bound does not apply.
CONF_AREA_B_DOWN_AFTER_SUNSET = "b_down_after_sunset"
CONF_AREA_B_UP_BEFORE_SUNRISE = "b_up_before_sunrise"

# Deadlines that drive *without* the lux value. In the dark half of the year
# the up threshold may never be reached, and the clock windows only ever
# permit a drive – they never trigger one. Off by default: switched on
# unasked, a deadline would move shutters in installations that are happy.
# The weekend value falls back to the weekday value when left empty.
CONF_AREA_B_LATEST_UP_ENABLED = "b_latest_up_enabled"
CONF_AREA_B_LATEST_UP = "b_latest_up"
CONF_AREA_B_WE_LATEST_UP = "b_we_latest_up"
CONF_AREA_B_LATEST_DOWN_ENABLED = "b_latest_down_enabled"
CONF_AREA_B_LATEST_DOWN = "b_latest_down"
CONF_AREA_B_WE_LATEST_DOWN = "b_we_latest_down"

# Never open automatically on a weekend. Rides on is_weekend_schedule(), so a
# configured workday sensor decides – which makes the same tick cover holidays
# and school breaks, not just Saturday and Sunday. Closing is untouched: the
# request is about sleeping in, not about sitting in the dark all day.
CONF_AREA_WE_NO_UP = "we_no_up"
# Make up an opening the "do not open" condition held back, once that condition
# ends while the day is still running (GitHub #14). Time and sun mode only - the
# brightness mode catches up by itself.
CONF_AREA_NO_UP_CATCH_UP = "no_up_catch_up"
# The mirror image for the evening (Tristan, Forum #197): somebody is still in
# the living room and wants to look into the garden. The evening drive waits
# while the condition holds and for this many minutes after it ends, then it
# is made up – always, unlike no_up: an evening drive that never comes leaves
# the house open to the street all night.
CONF_AREA_NO_DOWN_DELAY = "no_down_delay"
DEFAULT_AREA_NO_DOWN_DELAY = 5
# Close at this time at the latest, whatever the condition says. A presence
# sensor that hangs on "on" – or somebody asleep on the sofa – would otherwise
# keep the house open until morning. Empty = no limit. Counted from noon, so
# 00:30 is later than 23:30.
CONF_AREA_NO_DOWN_LATEST = "no_down_latest"
# Take that time from the area's own "down at the latest" (CDSystem1283,
# simon42 #319), which already knows weekdays and weekends. Sun and brightness
# mode only, the time mode has no such field. Without a time there, the one
# above still counts.
CONF_AREA_NO_DOWN_LATEST_PLAN = "no_down_latest_plan"
# A shading condition whose sensor delivers nothing keeps the shading from
# *starting* (GitHub #22). Off = ignored, as before. Never releases a shading
# that is already running: a sensor blinking must not raise the shutters.
CONF_AREA_SHADE_NEEDS_SENSORS = "shade_needs_sensors"

# Per-area sun protection (elevation range: active when min <= elev <= max)
CONF_AREA_SUN_PROTECT_ENABLED = "sun_protect_enabled"
# Optional switch entity id for the sun protection of one area, created by the
# integration. Separate from the area's automation switch on purpose: turning
# shading off for a cool week must not also stop the shutters from opening in
# the morning, and the season months are too coarse for a change of weather.
CONF_AREA_SUN_PROTECT_ENTITY_ID = "sun_protect_entity_id"
# What happens when shading ends because the sun has dropped below the range.
# Off (the default, and what every version up to 2.14 did) leaves the shutter
# where it stands, on the assumption that the evening close follows in a
# moment. That assumption holds in sun mode and breaks everywhere else: in
# brightness mode the lux threshold can be an hour away, in time mode the
# close time can be three. Until then the room sits at 50% in the dusk.
CONF_AREA_SHADE_RELEASE_OPENS = "shade_release_opens"
# Only shade a shutter that already stands at least as open as its shading
# position. Without it shading *opens* a shutter that is still closed for the
# night – the drive is the same in both directions, and the code cannot tell
# 50% "down from open" from 50% "up from closed" by the number alone.
CONF_AREA_SHADE_ONLY_WHEN_OPEN = "shade_only_when_open"
CONF_AREA_SHADE_PAUSE_ON_HAND = "shade_pause_on_hand"
CONF_AREA_SHADE_PAUSE_MAX = "shade_pause_max"
DEFAULT_AREA_SHADE_PAUSE_MAX = 0
CONF_AREA_ELEVATION_THRESHOLD = "elevation_threshold"  # legacy → maps to elevation_max
CONF_AREA_ELEVATION_MIN = "elevation_min"
CONF_AREA_ELEVATION_MAX = "elevation_max"
# Whether the sun's height is consulted at all. Off means a brightness sensor
# alone decides – the setup people with a lux meter per window actually want.
# Default on, so nothing changes for anyone who already has a range set.
CONF_AREA_ELEVATION_ENABLED = "elevation_enabled"
DEFAULT_AREA_ELEVATION_ENABLED = True
DEFAULT_AREA_ELEVATION_THRESHOLD = 4.0
DEFAULT_AREA_ELEVATION_MIN = 0.0
# 15° was a poor starting point: in summer the midday sun stands at 60°, so a
# freshly created area with shading switched on never shaded during the day.
# Only new areas are affected – the fallback for stored configs stays put.
DEFAULT_AREA_ELEVATION_MAX = 90.0

# Purely for the dashboard: a room temperature to show on the area card.
# Never read by any automation – it decides nothing.
CONF_AREA_TEMP_SENSOR = "temp_sensor"

# Per-area sun protection: compass direction of the windows (azimuth, degrees).
# 0 = North, 90 = East, 180 = South, 270 = West.
# Full circle (0–360) means "any direction" and keeps legacy behaviour.
CONF_AREA_AZIMUTH_ENABLED = "azimuth_enabled"
CONF_AREA_AZIMUTH_MIN = "azimuth_min"
CONF_AREA_AZIMUTH_MAX = "azimuth_max"
DEFAULT_AREA_AZIMUTH_MIN = 90.0
DEFAULT_AREA_AZIMUTH_MAX = 270.0

# Up to four extra conditions that must hold before shading kicks in.
# One mechanism covers radiation, brightness and temperature:
#   binary_sensor -> "on" satisfies the condition (hysteresis lives in the
#                    sensor itself, which is how most such helpers work)
#   numeric sensor -> satisfied at value >= on_above, released below off_below
# An unset, unknown or unavailable sensor never blocks shading (fail open).
SUN_CONDITION_SLOTS = ("a", "b", "c", "d")
# Domains whose state is on/off and nothing else, so they answer a condition
# directly instead of being read as a number. Helpers belong here: a house mode
# or a cleaning-service flag is an input_boolean, and without this it fell into
# the numeric branch, failed to parse and was *ignored* – a fail-open that
# looks exactly like a satisfied condition from the outside.
BOOLEAN_CONDITION_DOMAINS = (
    "binary_sensor.",
    "input_boolean.",
    "switch.",
    "schedule.",
)
CONF_SUN_COND_ENTITY = "sun_cond_{slot}_entity"
CONF_SUN_COND_ON_ABOVE = "sun_cond_{slot}_on_above"
CONF_SUN_COND_OFF_BELOW = "sun_cond_{slot}_off_below"
# Allowed states for a text condition, e.g. a weather entity or a scrape
# sensor reporting "sunny" / "bewölkt". Stored as a list of strings.
CONF_SUN_COND_STATES = "sun_cond_{slot}_states"
# Flips the numeric comparison: satisfied *below* on_above, released above
# off_below. Frost protection needs "colder than", every other user of this
# mechanism asks "warmer / brighter than". Kept out of sun_condition_keys()
# so the three places that unpack that tuple stay untouched.
CONF_SUN_COND_INVERT = "sun_cond_{slot}_invert"

# Awning protection reuses the very same slot mechanism, with one deliberate
# difference in meaning: here a satisfied slot means *danger*, not permission.
# "on" at a rain sensor, "wind above 30" and "colder than -2" all read the
# natural way round that, and the existing hysteresis then does exactly what is
# wanted – retract at on_above, release only below off_below.
AWNING_GUARD_WIND = "wind"
AWNING_GUARD_RAIN = "rain"
AWNING_GUARD_ICE = "ice"
AWNING_GUARD_SLOTS = (AWNING_GUARD_WIND, AWNING_GUARD_RAIN, AWNING_GUARD_ICE)

# Wind protection for venetian blinds (2.25.0). A slot of its own, deliberately
# *not* part of AWNING_GUARD_SLOTS: the awning loop walks that tuple, and a
# fourth entry would make every awning evaluate - and be barred by - a sensor
# it never asked for. Same mechanism otherwise (binary alarm sensor, number
# with hysteresis, text state), so a wind speed and a weather station's alarm
# contact both work without a line of new evaluation code. Venetian blinds
# stand much more wind than awnings, hence the separate threshold.
AWNING_GUARD_RWIND = "rwind"
STORM_GUARD_SLOTS = (AWNING_GUARD_RWIND,)
# Runtime state of the protection, per cover. Read by the drive paths through
# storm_barred(), so the string lives here and not in awning_guard.py.
AWNING_GUARD_STATE_KEY = "_awning_guard"

# Frost lock for shutters (2.38.0, eurofinder #237). Not the frost *position*
# (FROST_CONDITION_SLOT, which only shortens the evening drive): this one holds
# every automatic drive while it is cold. A slot of its own, global like the
# awning sensors, and a state key of its own - a blind may carry the wind
# protection *and* the frost lock, and one shared "barred" flag would let
# whichever was evaluated last decide for both.
FROST_LOCK_SLOT = "cold"
FROST_LOCK_SLOTS = (FROST_LOCK_SLOT,)
FROST_LOCK_STATE_KEY = "_frost_lock"
# Per shutter, all off by default (no migration): opt in, and where to stand
# while it is cold. Empty position = stay where it is, only hold still.
CONF_FROST_LOCK = "frost_lock"
CONF_FROST_LOCK_POSITION = "frost_lock_position"
CONF_FROST_LOCK_TILT = "frost_lock_tilt"
# Global: drive to where the schedule wants the shutter once the cold is over,
# for the drives the lock swallowed (the morning opening). On by default.
CONF_FROST_LOCK_CATCH_UP = "frost_lock_catch_up"
DEFAULT_FROST_LOCK_CATCH_UP = True

# Per venetian blind, all off / unchanged by default (no migration): opt in to
# the wind protection, and where to go when it blows. Not position_open - on a
# blind that is usually the lowered position with open slats.
CONF_STORM_GUARD = "storm_guard"
CONF_STORM_POSITION = "storm_position"
CONF_STORM_TILT = "storm_tilt"
DEFAULT_STORM_POSITION = 100
DEFAULT_STORM_TILT = 100

# An entity that locks the automation of one cover while it is "on": the
# actuator's own wind lock, a cleaning-the-windows helper. Nothing automatic is
# sent meanwhile. Named so it cannot be mistaken for lock_protection, which is
# the lock-out protection at an open door.
CONF_AUTOMATION_LOCK_ENTITY = "automation_lock_entity"

# Dusk retract: an awning drives to its rest position once this condition
# holds, and never automatically back out again once it clears - extending
# stays shading's job (if enabled) or a manual one. Lives on the awning
# itself, not the area: unlike wind/rain/ice this answers a question about
# one specific window ("is it dark enough for THIS one"), not the house.
# Own slot rather than reusing the guard mechanism on purpose - the guard
# ignores every automation switch by design (a storm must not care whether
# someone switched the awning off), and a comfort feature like this one
# should not.
AWNING_DUSK_SLOT = "dusk"

# Slot used for the alternative closing position. Same evaluation, own name.
CLOSE_CONDITION_SLOT = "close"
# Two slots, like ventilation: "warm today AND somebody at home" needs both.
# The first keeps its old key so existing setups carry over untouched.
CLOSE_CONDITION_SLOTS = (CLOSE_CONDITION_SLOT, "close_b")

# Automatic ventilation: drive to the ventilation position while every
# configured condition holds, and back to where the shutter stood before once
# one drops out. Two slots cover the asked-for case (a switch AND a value).
CONF_AREA_VENT_ENABLED = "vent_enabled"
VENT_CONDITION_SLOTS = ("vent_a", "vent_b")
# Blocks the automated *opening* while it holds – holidays, a late shift, a
# weekend away. Deliberately a condition slot rather than another pair of
# times: what people asked for is "whatever my holiday helper says", and the
# slot mechanism already speaks binary_sensor, input_boolean, schedule, a
# number with hysteresis and a list of states.
#
# Evaluated through _own_slot_met(), which is the right polarity here without
# a fourth one being invented: unset means no block, and an unreadable sensor
# means no block either. The opposite would leave every shutter down until
# somebody notices, and a shutter that stays shut is the one fault nobody can
# work around from inside the room.
NO_UP_CONDITION_SLOT = "no_up"

# "Do not close yet" – presence in the room, a TV that is on. Same polarity as
# no_up: unset or unreadable never holds. A dead presence sensor must not
# leave the windows uncovered all night.
NO_DOWN_CONDITION_SLOT = "no_down"

# Frost protection: do not close all the way, so the slats cannot freeze shut.
FROST_CONDITION_SLOT = "frost"

# Switches the shading over to the second position. Fail closed like the close
# and frost slots: with nothing configured the ordinary shading position
# applies, which is what every existing installation expects.
SUN_PROTECT_ALT_CONDITION_SLOT = "sp_alt"
# Slots that ask "below" rather than "above" unless told otherwise. Frost is
# always about falling temperatures, so users should not have to say so – and
# ice on an awning is the same question asked at the other end of the house.
# Dusk joins them for the same reason: a brightness sensor reads low at dusk,
# not high, and "darker than" should not need a checkbox to say so.
INVERTED_BY_DEFAULT_SLOTS = (
    FROST_CONDITION_SLOT,
    AWNING_GUARD_ICE,
    AWNING_DUSK_SLOT,
    FROST_LOCK_SLOT,
)
# Slots whose numeric branch always asks "colder than", whatever the stored
# invert flag says. Ticking "invert" off turned each of them into a heat
# switch: frost protection closing short on every warm evening, the ice guard
# retracting the awning all summer, the frost lock holding at noon in July.
# Nobody wants that, and eurofinder (simon42 #244, #262) asked twice what the
# checkbox is for. A binary sensor or a state list keeps the flag – there it
# describes the device, not the direction.
FORCED_BELOW_SLOTS = (
    FROST_CONDITION_SLOT,
    AWNING_GUARD_ICE,
    FROST_LOCK_SLOT,
)

# Standard weather conditions in Home Assistant, offered as checkboxes.
WEATHER_CONDITIONS = (
    "clear-night", "cloudy", "exceptional", "fog", "hail", "lightning",
    "lightning-rainy", "partlycloudy", "pouring", "rainy", "snowy",
    "snowy-rainy", "sunny", "windy", "windy-variant",
)


def sun_condition_keys(slot: str) -> tuple[str, str, str, str]:
    """Return (entity, on_above, off_below, states) option keys for a slot."""
    return (
        CONF_SUN_COND_ENTITY.format(slot=slot),
        CONF_SUN_COND_ON_ABOVE.format(slot=slot),
        CONF_SUN_COND_OFF_BELOW.format(slot=slot),
        CONF_SUN_COND_STATES.format(slot=slot),
    )


def sun_condition_invert_key(slot: str) -> str:
    """Return the "compare downwards" option key for a slot."""
    return CONF_SUN_COND_INVERT.format(slot=slot)


# Earliest and latest clock time for the sun mode. The moment computed from
# sunrise/sunset plus offset is clamped into this window, so "drive by sun
# elevation, but not before 07:30 and not after 09:00" becomes possible.
# Weekend values fall back to the weekday ones, like time_we_up does.
CONF_AREA_SUN_EARLIEST_UP = "sun_earliest_up"
CONF_AREA_SUN_LATEST_UP = "sun_latest_up"
CONF_AREA_SUN_EARLIEST_DOWN = "sun_earliest_down"
CONF_AREA_SUN_LATEST_DOWN = "sun_latest_down"
CONF_AREA_SUN_WE_EARLIEST_UP = "sun_we_earliest_up"
CONF_AREA_SUN_WE_LATEST_UP = "sun_we_latest_up"
CONF_AREA_SUN_WE_EARLIEST_DOWN = "sun_we_earliest_down"
CONF_AREA_SUN_WE_LATEST_DOWN = "sun_we_latest_down"

# Verify that a cover actually reached the requested position. Radio-driven
# shutters lose commands, and without this the integration would keep working
# with a position the cover never reached.
CONF_VERIFY_ENABLED = "verify_enabled"
CONF_VERIFY_AFTER = "verify_after"
CONF_VERIFY_TOLERANCE = "verify_tolerance"
CONF_VERIFY_RETRIES = "verify_retries"
DEFAULT_VERIFY_AFTER = 45
DEFAULT_VERIFY_TOLERANCE = 8
DEFAULT_VERIFY_RETRIES = 1
EVENT_COVER_FAILED = "shutter_pilot_cover_failed"

# Notifications (2.47.0, hamanni simon42 #285). Off by default and without a
# target nothing is sent. The switch is the one truth: the panel toggles it
# with its own command, never through save_settings - the settings form holds
# a copy from when it was opened and would turn it back (the 2.46.2 bug).
CONF_NOTIFY_ENABLED = "notify_enabled"
# Names of notify services, "mobile_app_pixel" or "notify.mobile_app_pixel".
CONF_NOTIFY_TARGETS = "notify_targets"
CONF_NOTIFY_FAILED = "notify_failed"
CONF_NOTIFY_WEATHER = "notify_weather"
CONF_NOTIFY_EMERGENCY = "notify_emergency"
CONF_NOTIFY_SENSOR = "notify_sensor"
# Quiet hours "HH:MM"; both set or nothing happens. The emergency ignores them.
CONF_NOTIFY_QUIET_FROM = "notify_quiet_from"
CONF_NOTIFY_QUIET_TO = "notify_quiet_to"
# One message per cover and occasion at most this often: a flapping sensor
# must not flood the phone.
NOTIFY_THROTTLE_SECONDS = 3600

# Global minimum distance between two drive commands, in seconds. The per-area
# delay cannot cover this: every area drives in its own task, so two areas still
# fire at the same moment – and radio protocols (433 MHz, HmIP) swallow commands
# that collide. 0 disables the throttle and is the previous behaviour.
CONF_MIN_DRIVE_GAP = "min_drive_gap"
DEFAULT_MIN_DRIVE_GAP = 0.0
MAX_MIN_DRIVE_GAP = 10.0

# Notfallöffnung (emergency open). Ein Alarm – etwa ein Rauchmelder – öffnet
# alle Rollläden und hält ihre Automatik an, bis jemand quittiert. Global: die
# Auslöser-Entitäten, ob automatisch quittiert wird und was danach geschieht.
# Je Rollladen nur ein Haken „Notfallöffnung ignorieren" (Vorgabe: aus), im
# Abschnitt „Verriegelungen". Markisen und Dachfenster nehmen nicht teil –
# eine Markise soll im Brandfall nicht ausfahren, ein Dachfenster ruht
# geschlossen.
CONF_EMERGENCY_ENTITIES = "emergency_entities"
CONF_EMERGENCY_AUTO_RESET = "emergency_auto_reset"
CONF_EMERGENCY_RESUME = "emergency_resume_after_reset"
CONF_EMERGENCY_IGNORE = "emergency_ignore"
EMERGENCY_STORAGE_VERSION = 1
EMERGENCY_POSITION = 100.0
EMERGENCY_REASON = "Notfallöffnung"
EVENT_EMERGENCY = "shutter_pilot_emergency"

# Covers that missed their target, {entity_id: position they got stuck at}.
# In hass.data next to the entry: saving in the panel reloads the entry, and a
# stuck shutter is not repaired by that.
FAILED_DATA_KEY = "shutter_pilot_failed"
# Wie oft und in welchem Abstand die Notfallöffnung nachprüft, ob ein Rollladen
# angekommen ist. Die allgemeine Fahrtkontrolle ist standardmäßig aus – hier
# darf das nicht vom Haken abhängen.
EMERGENCY_RETRY_DELAY = 20.0
EMERGENCY_RETRIES = 3

# How long shading is held after it is no longer needed, in minutes. Values and
# hysteresis already stop the shading from chattering on sensor noise, but a
# cloud drifting past ends the condition outright – and the shutters went up
# straight away. 0 keeps the immediate release.
CONF_AREA_SHADE_HOLD = "shade_hold"
DEFAULT_AREA_SHADE_HOLD = 0
MAX_AREA_SHADE_HOLD = 120

# Per-area shading season, as month numbers 1-12. Empty means all year.
# Ranges may wrap across the turn of the year (e.g. 10 -> 3 for winter).
CONF_AREA_SEASON_FROM = "season_from"
CONF_AREA_SEASON_TO = "season_to"

# Clock window in which shading may run at all, "HH:MM". Either bound may be
# left empty. Elevation, azimuth and the conditions all describe *the sun*;
# this one describes the household – "not before nine during the holidays,
# the room has to stay dark". Overridable per shutter, because that request
# is always about one window, not about the whole area.
#
# Deliberately no wrap across midnight, unlike the season and the azimuth: a
# shading window that runs through the night is not a configuration anybody
# means, and reading `from > to` as a wrap is exactly the range-versus-point
# confusion that cost four condition slots their effect in 2.8.0.
CONF_AREA_SHADE_FROM = "shade_from"
CONF_AREA_SHADE_TO = "shade_to"

# How much of the panel is shown. Purely a display setting: nothing in the
# backend reads it, no automation behaves differently, and switching never
# clears a value. It lives in the options rather than in the browser so phone
# and desktop show the same thing – and so the export can say which fields the
# user was looking at. A missing key is an install from before the setting
# existed; see helpers.effective_ui_mode().
CONF_UI_MODE = "ui_mode"
UI_MODE_SIMPLE = "simple"
UI_MODE_EXPERT = "expert"

# Global weather entity used to fetch today's forecast.
CONF_WEATHER_ENTITY = "weather_entity"

# Per-shutter override of the shading geometry, for rooms whose windows face
# different directions. Without the switch the area values apply unchanged.
CONF_SUN_GEOMETRY_OVERRIDE = "sun_geometry_override"

# Alternative closing position per shutter, used when the area's close
# condition is met. Empty means the normal closed position applies.
CONF_POSITION_CLOSED_ALT = "position_closed_alt"

# Closing position per shutter while the area's frost condition holds. Leaving
# a gap keeps the slats from freezing to the sill. Empty means no frost
# protection for this shutter, even when the area's condition is met.
CONF_POSITION_CLOSED_FROST = "position_closed_frost"
# Gegenstueck fuer die Hochfahrt: dieselbe Frost-Bedingung des Bereichs, eine
# eigene Position am Rollladen. Leer = faehrt wie immer ganz auf.
CONF_POSITION_OPEN_FROST = "position_open_frost"

# Per-area workday sensor. When set, "on" = weekday schedule, "off" = weekend
# schedule. Replaces the hard-coded Saturday/Sunday check (holidays, shift work).
CONF_AREA_WORKDAY_SENSOR = "workday_sensor"
# The same question asked separately for the evening (CDSystem1283, simon42
# #319): the evening before a day off may run late, so closing wants "is
# tomorrow a workday?" while opening wants "is today one?". Empty or dead =
# whatever decides the morning decides the evening too, as before.
CONF_AREA_WORKDAY_SENSOR_DOWN = "workday_sensor_down"

# Per-area presence simulation: random jitter in minutes applied to scheduled
# up/down times. 0 disables it. The offset is stable for a given day.
CONF_AREA_RANDOM_OFFSET = "random_offset"
DEFAULT_AREA_RANDOM_OFFSET = 0

# Per-area handling of manual positions:
#   never       – a manual position blocks automated opening until the next close
#   daily       – manual position only counts on the day it was set
#   next_action – scheduled actions always win over a manual position
#   pause       – no automatic drive at all for N minutes, then made up
CONF_AREA_MANUAL_OVERRIDE = "manual_override"
OVERRIDE_NEVER = "never"
OVERRIDE_DAILY = "daily"
OVERRIDE_NEXT_ACTION = "next_action"
OVERRIDE_PAUSE = "pause"
MANUAL_OVERRIDE_MODES = [OVERRIDE_NEVER, OVERRIDE_DAILY, OVERRIDE_NEXT_ACTION, OVERRIDE_PAUSE]
DEFAULT_AREA_MANUAL_OVERRIDE = OVERRIDE_NEVER
CONF_AREA_MANUAL_PAUSE = "manual_pause_minutes"
DEFAULT_AREA_MANUAL_PAUSE = 120
MAX_AREA_MANUAL_PAUSE = 720

# Global master switch entity id (stored in entry options after first setup)
CONF_MASTER_ENTITY_ID = "master_entity_id"

# Per-area light action
CONF_AREA_DOWN_LIGHT_ENTITY = "down_light_entity"
CONF_AREA_DOWN_LIGHT_BRIGHTNESS = "down_light_brightness"
DEFAULT_AREA_DOWN_LIGHT_BRIGHTNESS = 40

# ---------------------------------------------------------------------------
#  Awnings
# ---------------------------------------------------------------------------
# An awning is a cover like any other – it just shades by moving *out* instead
# of down. That is why it needs no second drive engine: sun protection drives
# to position_sun_protect and releases to position_open, and which number that
# is comes from the configuration, not from the code. Only two things really
# differ: an awning belongs in no schedule, and it has to come in when it blows.
CONF_DEVICE_KIND = "device_kind"
KIND_SHUTTER = "shutter"
KIND_AWNING = "awning"
# A roof window is the same idea once more, with the danger pointing the other
# way: an awning must come *in* when it blows, a window must come *shut* when
# it rains. Both therefore share the protection engine and stay out of every
# schedule; only the resting role differs, and that is read from the roles
# rather than hard-coded – see rest_role().
KIND_WINDOW = "window"
# A missing key is a shutter, so no stored configuration needs migrating.
DEFAULT_DEVICE_KIND = KIND_SHUTTER
# Kinds that carry the wind/rain/frost protection. Asked positively: a filter
# written as "not an awning" quietly lets every future kind through, which is
# how only_shutters() would have driven roof windows by the evening schedule.
GUARDED_KINDS = (KIND_AWNING, KIND_WINDOW)

# Defaults when creating an awning: at rest it is retracted, shading extends it.
# Exactly the other way round from a shutter, which is the whole trick.
DEFAULT_AWNING_POSITION_OPEN = 0
DEFAULT_AWNING_POSITION_SUN_PROTECT = 100
# Awnings that go in and out with every passing cloud are the classic
# complaint, and a fabric drive dislikes it more than a shutter motor does.
DEFAULT_AWNING_SHADE_HOLD = 15

# Defaults when creating a roof window. Closed is the safe position, so unlike
# an awning the rest role is position_closed; position_open is what the manual
# "open" button drives, and position_sun_protect is the airing gap the
# conditions drive to. 30 rather than 100 because a roof window left wide open
# is a draught, not ventilation.
DEFAULT_WINDOW_POSITION_CLOSED = 0
DEFAULT_WINDOW_POSITION_OPEN = 100
DEFAULT_WINDOW_POSITION_VENT = 30
# A window that opens and shuts with every degree wears the motor and slams.
DEFAULT_WINDOW_SHADE_HOLD = 15

# Keys that mean nothing on an awning. Converting a shutter deletes them
# instead of leaving them behind: stored, visible and ineffective is exactly
# the class of fault _silent_setting_notes() has been reporting since 2.10.2.
AWNING_UNUSED_KEYS = (
    CONF_AREA_UP_ID,
    CONF_POSITION_CLOSED,
    CONF_POSITION_CLOSED_ALT,
    CONF_POSITION_CLOSED_FROST,
    CONF_POSITION_OPEN_FROST,
    CONF_WINDOW_ENTITY_ID,
    CONF_WINDOW_ENTITY_ID_2,
    CONF_WINDOW_OPEN_STATE,
    CONF_WINDOW_TILTED_STATE,
    CONF_WINDOW_TILTED_ENTITY_ID,
    CONF_WINDOW_TILTED_ENTITY_STATE,
    CONF_POSITION_WHEN_WINDOW_OPEN,
    CONF_POSITION_WHEN_WINDOW_TILTED,
    CONF_LOCK_PROTECTION,
    CONF_MIN_POSITION_WHEN_OPEN,
    CONF_WINDOW_CLOSE_DEBOUNCE,
    CONF_WINDOW_KEEP_OPEN_MINUTES,
    CONF_WINDOW_CLOSE_DELAY_MINUTES,
    CONF_FROST_LOCK,
    CONF_FROST_LOCK_POSITION,
    CONF_FROST_LOCK_TILT,
    CONF_WINDOW_VENT_WHILE_OPEN,
    CONF_DRIVE_AFTER_CLOSE,
    CONF_DRIVE_AFTER_CLOSE_UP,
    CONF_WINDOW_REACT,
    CONF_LOCK_REPLAY,
    CONF_TILT_HAND_DETECT,
    *CONF_POSITION_SUN_PROTECT_LEVELS,
    *CONF_TILT_SUN_PROTECT_LEVELS,
    *CONF_KEEP_POSITION_SUN_PROTECT_LEVELS,
    *CONF_KEEP_TILT_SUN_PROTECT_LEVELS,
    CONF_PRIVACY_ENTITY,
    CONF_PRIVACY_INVERT,
    CONF_POSITION_PRIVACY,
    CONF_TILT_PRIVACY,
    CONF_KEEP_POSITION_PRIVACY,
    CONF_KEEP_TILT_PRIVACY,
    CONF_PRIVACY2_ENTITY,
    CONF_PRIVACY2_INVERT,
    CONF_POSITION_PRIVACY2,
    CONF_TILT_PRIVACY2,
    CONF_KEEP_POSITION_PRIVACY2,
    CONF_KEEP_TILT_PRIVACY2,
    CONF_BURGLAR_GUARD,
    CONF_POSITION_BURGLAR,
    CONF_TILT_BURGLAR,
    CONF_PRIVACY_SUN,
    CONF_POSITION_PRIVACY_SUN,
    CONF_TILT_PRIVACY_SUN,
    CONF_KEEP_POSITION_PRIVACY_SUN,
    CONF_KEEP_TILT_PRIVACY_SUN,
    CONF_OPEN_STAGE2,
    CONF_OPEN_STAGE2_TIME,
    CONF_OPEN_STAGE2_ENTITY,
    CONF_POSITION_OPEN_STAGE2,
    CONF_TILT_OPEN_STAGE2,
    CONF_KEEP_POSITION_OPEN_STAGE2,
    CONF_KEEP_TILT_OPEN_STAGE2,
    CONF_CLOSE_STAGE2,
    CONF_CLOSE_STAGE2_LUX_ENTITY,
    CONF_CLOSE_STAGE2_LUX,
    CONF_CLOSE_STAGE2_MINUTES,
    CONF_CLOSE_STAGE2_TIME,
    CONF_CLOSE_STAGE2_ENTITY,
    CONF_ADVENT,
    CONF_POSITION_ADVENT,
    CONF_TILT_ADVENT,
    CONF_KEEP_POSITION_ADVENT,
    CONF_KEEP_TILT_ADVENT,
    CONF_POSITION_CLOSED_STAGE2,
    CONF_TILT_CLOSED_STAGE2,
    CONF_KEEP_POSITION_CLOSED_STAGE2,
    CONF_KEEP_TILT_CLOSED_STAGE2,
    CONF_INSECT_GUARD,
    CONF_INSECT_GUARD_FROM,
    CONF_INSECT_GUARD_TO,
    CONF_INSECT_GUARD_ENTITY,
    CONF_INSECT_GUARD_INVERT,
    CONF_INSECT_GUARD_TEMP_ENTITY,
    CONF_INSECT_GUARD_TEMP_MIN,
    CONF_REFERENCE_RUN,
    CONF_REFERENCE_RUN_DAYS,
    CONF_REFERENCE_RUN_TIME,
    CONF_REFERENCE_RUN_WEEKDAY,
    CONF_REFERENCE_RUN_MONTHDAY,
    CONF_REFERENCE_RUN_FULL,
    CONF_STORM_GUARD,
    CONF_STORM_POSITION,
    CONF_STORM_TILT,
    CONF_AUTOMATION_LOCK_ENTITY,
    CONF_KEEP_POSITION_OPEN,
    CONF_KEEP_POSITION_CLOSED,
    CONF_KEEP_POSITION_SUN_PROTECT,
    CONF_KEEP_TILT_OPEN,
    CONF_KEEP_TILT_CLOSED,
    CONF_KEEP_TILT_SUN_PROTECT,
    CONF_TILT_AFTER_POSITION,
    CONF_TILT_ENABLED,
    CONF_TILT_OPEN,
    CONF_TILT_CLOSED,
    CONF_TILT_SUN_PROTECT,
    CONF_EMERGENCY_IGNORE,
)

# Keys that mean nothing on a roof window. It has no schedule, so the upward
# area and the alternative closing positions go; the window contact keys go
# because the cover *is* the window. Tilt stays out too: a roof window opens by
# an angle, and that angle is its position.
WINDOW_UNUSED_KEYS = (
    CONF_AREA_UP_ID,
    CONF_POSITION_CLOSED_ALT,
    CONF_POSITION_CLOSED_FROST,
    CONF_POSITION_OPEN_FROST,
    CONF_WINDOW_ENTITY_ID,
    CONF_WINDOW_ENTITY_ID_2,
    CONF_WINDOW_OPEN_STATE,
    CONF_WINDOW_TILTED_STATE,
    CONF_WINDOW_TILTED_ENTITY_ID,
    CONF_WINDOW_TILTED_ENTITY_STATE,
    CONF_POSITION_WHEN_WINDOW_OPEN,
    CONF_POSITION_WHEN_WINDOW_TILTED,
    CONF_LOCK_PROTECTION,
    CONF_MIN_POSITION_WHEN_OPEN,
    CONF_WINDOW_CLOSE_DEBOUNCE,
    CONF_WINDOW_KEEP_OPEN_MINUTES,
    CONF_WINDOW_CLOSE_DELAY_MINUTES,
    CONF_FROST_LOCK,
    CONF_FROST_LOCK_POSITION,
    CONF_FROST_LOCK_TILT,
    CONF_WINDOW_VENT_WHILE_OPEN,
    CONF_DRIVE_AFTER_CLOSE,
    CONF_DRIVE_AFTER_CLOSE_UP,
    CONF_WINDOW_REACT,
    CONF_LOCK_REPLAY,
    CONF_TILT_HAND_DETECT,
    *CONF_POSITION_SUN_PROTECT_LEVELS,
    *CONF_TILT_SUN_PROTECT_LEVELS,
    *CONF_KEEP_POSITION_SUN_PROTECT_LEVELS,
    *CONF_KEEP_TILT_SUN_PROTECT_LEVELS,
    CONF_PRIVACY_ENTITY,
    CONF_PRIVACY_INVERT,
    CONF_POSITION_PRIVACY,
    CONF_TILT_PRIVACY,
    CONF_KEEP_POSITION_PRIVACY,
    CONF_KEEP_TILT_PRIVACY,
    CONF_PRIVACY2_ENTITY,
    CONF_PRIVACY2_INVERT,
    CONF_POSITION_PRIVACY2,
    CONF_TILT_PRIVACY2,
    CONF_KEEP_POSITION_PRIVACY2,
    CONF_KEEP_TILT_PRIVACY2,
    CONF_BURGLAR_GUARD,
    CONF_POSITION_BURGLAR,
    CONF_TILT_BURGLAR,
    CONF_PRIVACY_SUN,
    CONF_POSITION_PRIVACY_SUN,
    CONF_TILT_PRIVACY_SUN,
    CONF_KEEP_POSITION_PRIVACY_SUN,
    CONF_KEEP_TILT_PRIVACY_SUN,
    CONF_OPEN_STAGE2,
    CONF_OPEN_STAGE2_TIME,
    CONF_OPEN_STAGE2_ENTITY,
    CONF_POSITION_OPEN_STAGE2,
    CONF_TILT_OPEN_STAGE2,
    CONF_KEEP_POSITION_OPEN_STAGE2,
    CONF_KEEP_TILT_OPEN_STAGE2,
    CONF_CLOSE_STAGE2,
    CONF_CLOSE_STAGE2_LUX_ENTITY,
    CONF_CLOSE_STAGE2_LUX,
    CONF_CLOSE_STAGE2_MINUTES,
    CONF_CLOSE_STAGE2_TIME,
    CONF_CLOSE_STAGE2_ENTITY,
    CONF_ADVENT,
    CONF_POSITION_ADVENT,
    CONF_TILT_ADVENT,
    CONF_KEEP_POSITION_ADVENT,
    CONF_KEEP_TILT_ADVENT,
    CONF_POSITION_CLOSED_STAGE2,
    CONF_TILT_CLOSED_STAGE2,
    CONF_KEEP_POSITION_CLOSED_STAGE2,
    CONF_KEEP_TILT_CLOSED_STAGE2,
    CONF_INSECT_GUARD,
    CONF_INSECT_GUARD_FROM,
    CONF_INSECT_GUARD_TO,
    CONF_INSECT_GUARD_ENTITY,
    CONF_INSECT_GUARD_INVERT,
    CONF_INSECT_GUARD_TEMP_ENTITY,
    CONF_INSECT_GUARD_TEMP_MIN,
    CONF_REFERENCE_RUN,
    CONF_REFERENCE_RUN_DAYS,
    CONF_REFERENCE_RUN_TIME,
    CONF_REFERENCE_RUN_WEEKDAY,
    CONF_REFERENCE_RUN_MONTHDAY,
    CONF_REFERENCE_RUN_FULL,
    CONF_STORM_GUARD,
    CONF_STORM_POSITION,
    CONF_STORM_TILT,
    CONF_AUTOMATION_LOCK_ENTITY,
    CONF_KEEP_POSITION_OPEN,
    CONF_KEEP_POSITION_CLOSED,
    CONF_KEEP_POSITION_SUN_PROTECT,
    CONF_KEEP_TILT_OPEN,
    CONF_KEEP_TILT_CLOSED,
    CONF_KEEP_TILT_SUN_PROTECT,
    CONF_TILT_AFTER_POSITION,
    CONF_TILT_ENABLED,
    CONF_TILT_OPEN,
    CONF_TILT_CLOSED,
    CONF_TILT_SUN_PROTECT,
    CONF_EMERGENCY_IGNORE,
)

# How long after the last exceedance the awning stays in, in minutes. Value
# hysteresis alone is not enough for wind: a gust is over in twenty seconds and
# the awning still must not go straight back out.
CONF_AWNING_GUARD_LOCKOUT = "guard_{slot}_lockout"
DEFAULT_AWNING_LOCKOUT = {
    AWNING_GUARD_WIND: 20,
    AWNING_GUARD_RAIN: 30,
    # Frost does not gust. The hysteresis on the temperature is the whole story.
    AWNING_GUARD_ICE: 0,
    AWNING_GUARD_RWIND: 20,
    # Like ice: the temperature hysteresis is the whole story.
    FROST_LOCK_SLOT: 0,
}
MAX_AWNING_LOCKOUT = 120

# How long an unreadable guard sensor is tolerated before the awning is pulled
# in, in minutes. Extending is barred from the first second either way – the
# grace only covers the far more drastic forced retraction, so that a sensor
# blinking out for a moment during a restart does not yank every awning in.
CONF_AWNING_SENSOR_GRACE = "awning_sensor_grace"
DEFAULT_AWNING_SENSOR_GRACE = 10
MAX_AWNING_SENSOR_GRACE = 120

# Why an awning is currently barred from extending.
GUARD_REASON_UNAVAILABLE = "sensor_unavailable"

# Extending further as the sun sinks: at a high sun a short projection shades
# the same area that needs the full one later on. Two anchor points with a
# straight line between them, because that is a rule one can explain in a form
# without asking for the mounting height.
CONF_AWNING_TRACK_ENABLED = "awning_track_enabled"
CONF_AWNING_TRACK_HIGH_ELEV = "awning_track_high_elev"
CONF_AWNING_TRACK_HIGH_POS = "awning_track_high_pos"
CONF_AWNING_TRACK_LOW_ELEV = "awning_track_low_elev"
CONF_AWNING_TRACK_LOW_POS = "awning_track_low_pos"
# Minimum change before the awning is moved again. Without it the motor runs a
# few percent every single minute, which is the surest way to wear out a drive
# and to make the owner switch the whole thing off.
CONF_AWNING_TRACK_STEP = "awning_track_step"
DEFAULT_AWNING_TRACK_HIGH_ELEV = 60.0
DEFAULT_AWNING_TRACK_HIGH_POS = 60
DEFAULT_AWNING_TRACK_LOW_ELEV = 20.0
DEFAULT_AWNING_TRACK_LOW_POS = 100
DEFAULT_AWNING_TRACK_STEP = 10

EVENT_AWNING_RETRACTED = "shutter_pilot_awning_retracted"


def awning_lockout_key(slot: str) -> str:
    """Return the lockout option key for a guard slot."""
    return CONF_AWNING_GUARD_LOCKOUT.format(slot=slot)


# Defaults
DEFAULT_POSITION_OPEN = 100
DEFAULT_POSITION_CLOSED = 0
DEFAULT_POSITION_SUN_PROTECT = 50
DEFAULT_POSITION_WHEN_WINDOW_OPEN = 100
DEFAULT_POSITION_WHEN_WINDOW_TILTED = 50
DEFAULT_WINDOW_OPEN_STATE = "on"
DEFAULT_WINDOW_TILTED_STATE = "none"  # "none" = no tilted state, use open only
DEFAULT_MIN_POSITION_WHEN_OPEN = 20
DEFAULT_AREA_BRIGHTNESS_DOWN_THRESHOLD = 400
DEFAULT_AREA_BRIGHTNESS_UP_THRESHOLD = 500
DEFAULT_AREA_TIME_UP = "07:00"
DEFAULT_AREA_TIME_DOWN = "19:00"
DEFAULT_AREA_TIME_WE_UP = "08:00"
DEFAULT_AREA_TIME_WE_DOWN = "20:00"
DEFAULT_AREA_W_UP_FROM = "05:00"
DEFAULT_AREA_W_UP_TO = "09:00"
DEFAULT_AREA_W_DOWN_FROM = "16:00"
DEFAULT_AREA_W_DOWN_TO = "23:59"
DEFAULT_AREA_WE_UP_FROM = "07:00"
DEFAULT_AREA_WE_UP_TO = "10:00"
DEFAULT_AREA_WE_DOWN_FROM = "16:00"
DEFAULT_AREA_WE_DOWN_TO = "23:59"
DEFAULT_AREA_B_LATEST_UP = "09:00"
DEFAULT_AREA_B_LATEST_DOWN = "18:00"
