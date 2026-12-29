# Shutter Pilot

> **Automatic shutter/blind control for Home Assistant**

[![hacs_badge](https://img.shields.io/badge/HACS-Default-41BDF5.svg)](https://github.com/hacs/integration)
[![GitHub Release](https://img.shields.io/github/v/release/fschubi/shutter_pilot)](https://github.com/fschubi/shutter_pilot/releases)
[![License](https://img.shields.io/github/license/fschubi/shutter_pilot)](LICENSE)
[![PayPal](https://img.shields.io/badge/Donate-PayPal-00457C?logo=paypal&logoColor=white)](https://paypal.me/fschubi)

[Deutsche Version / German version](README.de.md)

---

Shutter Pilot is a Home Assistant custom integration that automates your shutters, blinds, and roller shutters based on **time schedules**, **brightness sensors**, or **sun position**. It adds a dedicated **sidebar panel** for easy management directly within Home Assistant.

## Features

- **Four control modes** per area: time-based, brightness-based (lux sensor), sun position (sunrise/sunset) – or no schedule at all, for shading only
- **Sidebar panel** with Dashboard, Areas, Shutters, Awnings and Roof windows tabs for full management
- **Window/door sensors** – automatically opens shutters when windows are opened
- **Lock protection** – prevents full closing when a door is open
- **Sun protection with compass direction** – shades only when the sun is within the elevation range **and** actually facing the windows
- **Drive-after-close** – catches up scheduled movements when a window was still open
- **Per-shutter positions** – configurable open, closed, and sun-protection positions
- **Slat control** – optional tilt angle for venetian blinds
- **Workday sensor** – handles public holidays, vacation and shift work instead of a fixed Saturday/Sunday rule
- **Presence simulation** – random ±X minute offset on scheduled times
- **Light actions** – turn on a light/switch when shutters close
- **Auto-mode switches** – enable/disable automation per area via HA switches
- **Own entities** – next scheduled action and sun protection state as sensors for dashboards and automations
- **Multi-language panel** – automatically adapts to your HA language (11 languages)
- **Weekday/weekend schedules** – separate time windows for weekdays and weekends (time mode and brightness mode)
- **Sun info on dashboard** – shows next sunrise/sunset, configured offsets, and calculated trigger times for sun-mode areas
- **Awnings** – their own tab, shading without any schedule, with **wind, rain and frost protection** (applies even with automation switched off) and optional sun tracking of the extension
- **Roof windows** – their own tab, opening by conditions (indoor temperature, for instance), with **rain, wind and frost protection** shutting them again
- **Up to four shading conditions** – binary sensor, numeric value with hysteresis or text state (weather condition), per area and overridable per shutter
- **Weather forecast** – its own daily high, low and condition sensors from your `weather.*` entity, usable directly as conditions
- **Partial closing, frost protection and automatic ventilation** – each with its own condition per area
- **Advent season** – in the evening only to an Advent position (or not at all), fully closed later, so the window decorations stay visible
- **Frost lock** – no automatic drive in frost, optional frost position and catch-up afterwards, with one central temperature sensor
- **Emergency open** – a smoke detector (or any trigger) opens every shutter and stops the automation until someone acknowledges, by hand or automatically
- **Manual positions are respected** – three modes for how long a position set by hand keeps the automation away
- **Drive verification** – checks after each automated drive whether the position was reached, and repeats the command if not
- **Positions survive a restart** – corrected on startup if the cover integration restored the wrong state
- **Settings export** – one report with every setting and the current decision per shutter, for bug reports

## Screenshots

Click an image to open it **full size** on GitHub (thumbnails are scaled down in this page).

<p align="center">
  <a href="docs/screenshots/dashboard.png" title="Dashboard – full size">
    <img src="docs/screenshots/dashboard.png" alt="Shutter Pilot – Dashboard tab" width="280" />
  </a>
  &nbsp;&nbsp;
  <a href="docs/screenshots/areas.png" title="Areas – full size">
    <img src="docs/screenshots/areas.png" alt="Shutter Pilot – Areas tab" width="280" />
  </a>
  &nbsp;&nbsp;
  <a href="docs/screenshots/shutters.png" title="Shutters – full size">
    <img src="docs/screenshots/shutters.png" alt="Shutter Pilot – Shutters tab" width="280" />
  </a>
</p>

<p align="center">
  <b>Dashboard</b> · <b>Areas</b> · <b>Shutters</b>
</p>

## Installation

### HACS (Recommended)

Since 18 October 2026 Shutter Pilot is part of the **official HACS default
store** – adding a custom repository is no longer needed.

1. Open HACS in Home Assistant
2. Search for **Shutter Pilot**
3. Open it and click **Download**
4. Restart Home Assistant

[![Open in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=fschubi&repository=shutter_pilot&category=integration)

> **Already installed through a custom repository?** Nothing to do – updates
> keep arriving as before.

### Manual

1. Download the latest release from [GitHub Releases](https://github.com/fschubi/shutter_pilot/releases)
2. Copy the `custom_components/shutter_pilot` folder to your HA `config/custom_components/` directory
3. Restart Home Assistant

## Setup

1. Go to **Settings → Devices & Services → Add Integration**
2. Search for **Shutter Pilot** and click to add
3. After setup, "Shutter Pilot" appears in the sidebar

> **Note:** The panel is available to every user in the sidebar, but **only an administrator can configure it**. Without administrator rights the panel shows the dashboard with the control buttons (up, down, stop, sun protection, ventilate); the tabs for areas, shutters and settings as well as the master and auto switches are hidden. Every write command is checked server-side on top of that.

### Assistants

Three assistants walk you through the setup question by question – for an **area**, for a **shutter, awning or roof window**, and for the **settings**. Every question comes with a short explanation of what it does and, where needed, *what you need* for it (a sensor, a helper). Entities show what they report right now, positions have a **Test drive** button, and the sun protection shows where the sun is at this moment.

- **First start:** as long as no shutter has been set up, the dashboard opens the area assistant. At the end you tick the shutters from Home Assistant and pick a kind for each (window, patio door, venetian blind, shutter on a roof window, awning, motorised roof window) – the kind sets sensible starting values, e.g. a patio door stays fully open while it is open. Everything is stored in one go. "Skip" leads to the normal dashboard, which then carries a **Guided setup** button.
- **Further rooms:** the **Set up an area with the assistant** button on the *Areas* tab, **Set up with the assistant** on the *Shutters*, *Awnings* and *Roof windows* tabs.
- **Changing things later:** the ✨ button in every list row opens the assistant for that entry with an overview of all questions and their current answers. Only what you change is changed; a setting that none of the answers describes stays as it is ("own setting") until you pick something else. Before saving you see what changes, old and new, plus notes on what takes precedence (e.g. lock-out protection before the evening drive) and gaps (e.g. a frost lock without a sensor).
- **Inside the forms:** the ✨ button in a section header goes through just that section with the assistant. The forms stay as they were.
- **Editing an area:** the area's shutters are listed on their own page (↑ opens with it, ↓ closes); a click opens that shutter's assistant. Unsaved changes to the area would be lost, so the assistant asks first.

### Simple view and expert view### Simple view and expert view

The dashboard (the "whole house" block) and the top of the settings carry the switch **View: Simple / Expert**.

| | Simple | Expert |
| --- | --- | --- |
| Area | name, mode, schedule (time / brightness / sun position, weekdays and weekend) | everything |
| Shutter | entity, areas, positions open / closed / sun protection, window contact with lock-out protection and catch-up | everything |
| Settings | export | everything |
| Awnings and roof windows tabs | only if something is already set up there | always |

- The switch changes **the display only**. No value is cleared, no automation behaves differently, and the integration does not reload when you switch.
- **Whatever you already use stays visible** – a section or field that differs from its default is shown in the simple view as well (sections are tagged "Expert"). Slats appear on their own when the cover reports them.
- The end of every form says how many settings are hidden, with a "Show all" button.
- New installs start in the simple view. An install that already has shutters when it is updated stays in the expert view.

**Help for a setting:** the question mark next to a label opens its explanation right below, a second click closes it. Warnings are always shown.
- The view applies to the whole install (phone and desktop show the same) and is named in the export.

The remaining chapters of this guide describe the expert view.

## Configuration

All configuration is done through the **Shutter Pilot sidebar panel**:

### Areas (Tab "Areas")

Click **"Add area"** to create a new area. Choose a control mode:

| Mode | Description |
|------|-------------|
| **Time** | Shutters go up/down at fixed times with separate weekday/weekend schedules |
| **Brightness** | Driven by a lux sensor with **separate thresholds for up and down** and allowed time windows. The up threshold may sit below the down threshold (up from 50 lx in the morning, down already at 100 lx in the evening) as long as the time windows do not overlap |
| **Sun position** | Uses Home Assistant's sunrise/sunset tracking with configurable offsets |
| **No schedule** | The area drives neither by clock, lux nor sun position – only sun protection and ventilation apply. For anyone using Shutter Pilot purely for shading, and for awning areas |

Each area can also have:
- **Sun protection** – drives shutters to a mid-position when the sun is within the elevation range **and** facing the windows
- **Extra shading conditions** – up to four sensors that must also be satisfied (see below)
- **Manual position** – how long a position set by hand keeps the automation from opening (see below)
- **Light action** – turns on a light/switch entity when shutters close
- **Drive delay** – seconds between individual shutters (prevents circuit overload)

### Shutters (Tab "Shutters")

Click **"Add shutter"** to assign a cover entity to an area:

- **Cover entity** – your `cover.*` entity
- **Window sensor** – optional `binary_sensor.*` for window open/tilt detection
- **Second window contact** – for double-casement windows with one contact per leaf. Both are read together: the window counts as open as soon as either reports it, so lock protection, the ventilation position and the catch-up drive stay in force while only the second leaf is open. The same states as for the first contact apply – two leaves of one window are the same hardware twice
- **Extra sensor for "tilted"** – only needed if your window exposes two separate entities, one for open and one for tilted. Leave empty for a single 3-state contact
- **Window state "open"** – which state of the entity means "the window is open". A `binary_sensor` only ever reports `on` or `off`, and which of the two means open depends on the contact, so the state it currently reports is shown below the field. The usual spellings (`on`/`open`/`true`) count as the same, as do `off`/`closed`. A 3-state `sensor` is read directly; `tilted`, `tilt` (EnOcean window handle), `gekippt` and `kipp` count as tilted
- **Area Up / Area Down** – which area controls this shutter for up/down movements
- **Position sliders** – open, closed, and sun protection positions (0-100%)
- **Lock protection** – minimum position when a door is open (prevents lockout)
- **Drive after close** – catches up a missed close command when the window was still open **or tilted**. Until then, without the option below, the shutter does **not move at all** – not even to the tilted position. Since 2.7.0 the note survives a Home Assistant restart; it is discarded after 24 hours, because a drive from two days ago says nothing about what should happen now
- **Move to the ventilation position while the window is open or tilted** – only shown with the option above. Without it the shutter stays exactly where it is until the window closes; with it, it already moves to the position for "open" or "tilted", as far as the lock protection allows, and the full drive stays pending. Off by default: it moves shutters every evening in installations nobody complained about
- **Window contact drives the shutter** – on by default. Off turns the contact into a pure lock: it moves nothing itself (no ventilation or tilt position), but automatic drives still wait for it and run after the window closes. Meant for patio doors and venetian blinds that must not react when somebody walks through
- **Catch up opening too** – with the window open or tilted, a due opening drive (time or brightness) is held back and runs after the window closes, slat angle included. Off by default, and independent of *Drive after close*: anyone who has that set keeps opening in the morning as before. Meant for venetian blinds, where "open" and "closed" share one position and the opening drive would lower the blind in front of an open door
- **Drive reports no position (blind)** – for one-way radio such as Somfy RTS. Those drives never answer, and every check that needs a position used to give up, which silently disabled window triggers and automatic ventilation for them. With this ticked, Shutter Pilot reasons with the position it last sent instead. Verification skips such shutters anyway, since there is nothing to verify
- **"My" position** – only shown with the option above. Somfy RTS and relatives know a third stop, taught once on the motor; Home Assistant exposes it as a button (Overkiz) or you wrap it in a script. Name the entity and the percentage it stands for, and any target within 15 % of it is driven by pressing that button instead of falling back to an end stop. Without it every intermediate position on such a drive becomes fully open or fully closed **Also for drives that can position but report nothing** (Jarolift controllers offer both): with the option above ticked, the button wins over the position command for a target near the taught value, because the position of such a drive is only the controller's time-based estimate. Without the tick, the number stays the more precise instruction.
- **Close delay** – how long "closed" has to hold before the shutter drives back (0–30 s, default 5 s). Turning the handle from tilted to open drags the contact through "closed"; without a wait the shutter drives back immediately and never reaches the open position. `0` disables the wait
- **Delay the return after closing** – this many minutes (0–120, default 0 = off) the shutter waits after the window or door closed, on top of the delay above, before it drives back. Meant for the patio door in winter: step out, pull the door shut against the cold, and do not get locked out. Opening the door again restarts the wait. A restart or saving a setting cancels the wait
- **Keep open before opening** – if the scheduled opening is due within this many minutes (0–240, default 0 = off), the shutter stays up when the window closes instead of driving back down. Meant for airing just before sunrise. The area used for opening decides, in time or sun mode; in brightness mode and when the opening is blocked (weekend hook, "no opening" condition) the option does not apply and the shutter drives back as before

### Dashboard

The Dashboard tab shows all areas as cards with:
- Current shutter positions (live)
- Room temperature, if the area has a sensor set for it (display only)
- Auto-mode toggle per area
- **Sun info panel** for sun-mode areas: next sunrise/sunset, offset, calculated trigger time, current elevation
- Quick action buttons: **Up**, **Stop**, **Down**, **Sun protection**, **Ventilate**

Above the cards sits one block for everything that applies house-wide: the same
five buttons for all shutters at once, automation and shading on or off for every
area, and the figures nobody wants to look up per area – sunrise, sunset, current
elevation and azimuth, today's forecast high and condition.

## Services

| Service | Description |
|---------|-------------|
| `shutter_pilot.open_group` | Open all shutters in an area |
| `shutter_pilot.close_group` | Close all shutters in an area |
| `shutter_pilot.stop_group` | Stop every moving shutter, awning and roof window in an area |
| `shutter_pilot.sun_protect_group` | Move all shutters in an area to sun protection position |
| `shutter_pilot.ventilate_group` | Move all shutters in an area to the ventilation position |
| `shutter_pilot.retract_awnings` | Retract every awning at once – no stagger, for an announced storm warning |
| `shutter_pilot.emergency_open` | Trigger the [emergency open](#emergency-open) by hand |
| `shutter_pilot.emergency_reset` | Acknowledge the emergency open. Refused while a trigger still reports, unless `force: true` |
| `shutter_pilot.resume_automation` | Hand shutters back to the automation after an outside drive. Clears the manual override and drives straight to the position that applies right now. With `area_id` it means every shutter the area drives in *either* direction |

`area_id` (e.g. `living`, `bedroom`) is **optional on every service**: left out, the
service walks all areas – "all shutters up" is one call, not one per area. Every
shutter moves to its own configured position. No shutter is driven twice: the up
service filters on the up area, the down ones on the down area.

## Entities

Besides the panel, Shutter Pilot creates entities you can use on regular dashboards and in your own automations:

| Entity | Description |
|--------|-------------|
| `switch.shutter_pilot_system` | Master switch for all automation |
| `switch.shutter_pilot_auto_<area>` | Automation per area |
| `switch.shutter_pilot_sonnenschutz_<area>` | Shading per area – shading only, the rest of the automation keeps running |
| `switch.shutter_pilot_rollladen_<name>` | Automation per shutter (named after the **Name** field) |
| `sensor.shutter_pilot_<area>_next_action` | Timestamp of the next scheduled movement, attribute `direction` = `up`/`down` |
| `binary_sensor.shutter_pilot_<area>_sun_protection` | `on` while shading is active |
| `sensor.shutter_pilot_status` | The house at a glance: state `open` / `closed` / `partial`, attributes `open`, `closed`, `partial`, `mostly`, `display`, `awnings_extended`, `awnings_retracted`, `windows_open`, `windows_closed`, `shading_active`, `shading_areas`, `shading_covers`. Awnings and roof windows are counted apart – a retracted awning is at rest, not "the house is shut", and a tilted roof window does not make the house open |
| `sensor.shutter_pilot_notice` | The most important notice: emergency open, fault, movement, burglar protection, shading or a partly open shutter, see [Status and notice](#status-and-notice-on-the-dashboard) |
| `switch.shutter_pilot_benachrichtigungen` | Notifications on/off – the same value as the tick under Settings |
| `switch.shutter_pilot_notfalloffnung_ausgelost` | **Emergency open triggered** – `on` while it is latched. Turn it off to acknowledge, turn it on to trigger. Attributes: `since`, `triggered_by`, `triggers`, `triggers_active` |
| `button.shutter_pilot_notfalloffnung_quittieren` | Acknowledges the emergency open – for a dashboard where a toggle is one tap too many |
| `switch.shutter_pilot_markise_<name>` | Automation per awning (wind and rain protection still applies) |
| `switch.shutter_pilot_dachfenster_<name>` | Automation per roof window (rain, wind and frost protection still applies) |
| `binary_sensor.shutter_pilot_<name>_sperre` | `on` while the awning must not extend or the roof window must not open. Attributes: `reasons`, `release_in_seconds` |

### Status and notice on the dashboard

Two entities answer two questions: **how does the house stand?** and **is there anything to know?** Home Assistant shows both in English or German; automations keep using the values from the table.

`sensor.shutter_pilot_status` says `partial` as soon as a single shutter stands differently. The attribute `mostly` tells how the majority stands (`open` / `closed`, `partial` on a tie), so a card can say "Closed + partly open".

`sensor.shutter_pilot_notice` always shows the most important notice, in this order:

| State | Shown as | `detail` names |
| --- | --- | --- |
| `emergency` | Emergency open | – |
| `fault` | Fault: a shutter did not reach its target. Needs **drive verification** in the settings. Clears once the shutter moves again, and on a restart | the shutters |
| `moving` | Moving. Only for drives that report their movement | the shutters |
| `burglar` | Burglar protection | the protected shutters |
| `shading` | Shading | the areas |
| `partial` | Partly open, without the shutters being shaded | the shutters |
| `normal` | Nothing to report | – |

If several apply, the attribute `active` lists them all, and attributes of the same name hold the names for each. A card without a template:

```yaml
type: tile
entity: sensor.shutter_pilot_notice
state_content:
  - state
  - detail
```

**Movement as the first word:** for "Moving, shading" instead of "Open, moving" there are two more attributes:

| Attribute | Content |
| --- | --- |
| `display` on the status | `moving` while anything moves (awnings and roof windows included), otherwise the same value as `mostly` |
| `context` on the notice | the most important notice apart from the movement itself, otherwise `normal`. A moving shutter does not count as partly open here |

`context` names what currently holds in the house, not necessarily the reason for the movement.

The entity's name follows the language of Home Assistant; in German it is `sensor.shutter_pilot_hinweis`.

## Switching automation off

Automation can be paused on three levels, independently of each other:

| Level | Effect |
|-------|--------|
| **Master switch** | the whole integration stops driving |
| **Area** | only this area pauses |
| **Shutter** | exactly this shutter stays put, the rest of its area keeps going |

The shutter level is meant for a shutter that must not move for a while – a broken drive waiting for a spare part.

It can be toggled in three equivalent places:

- on the **dashboard**, right in the shutter row of its area
- in the **Shutters** tab list
- through the `switch.shutter_pilot_rollladen_<name>` entity, from your own automations too

The **Automation active** checkbox in the shutter form sets the initial value. A disabled shutter also gets an icon on the dashboard, so nobody has to guess why it stays put.

Note that only **automation** is switched off. Manual control keeps working – the dashboard buttons, the `open_group`/`close_group` services and the cover entity itself. Otherwise you could not even test the shutter after repairing it.

## Manual positions

Shutter Pilot tells its own drives apart from everyone else's – the wall
switch, the remote, the cover entity on a dashboard. A shutter somebody parks
half way by hand is not opened by the next automated up drive. How long that
lasts is set per area under **Manual position**:

| Setting | Effect |
|---------|--------|
| **Until the next closing run** (default) | the hand-set position holds until the area closes again in the evening |
| **Only on the same day** | the next morning the automation takes over again |
| **Automation always wins** | the next scheduled drive moves the shutter as usual |
| **Pause, then catch up** | the automation leaves the shutter alone for a fixed time (5–720 minutes, default 120) and then takes over again |

Unlike the first two, **Pause, then catch up** holds back not only the opening
but also the evening close, shading and ventilation – only for the shutter that
was moved by hand. If a scheduled drive was skipped meanwhile, it is made up
afterwards as long as it still fits: a missed evening close is not run the next
morning. If you open a shutter again after its evening close, nothing was
missed and it stays open. Every further hand drive restarts the pause, and it
survives a restart. Wind, rain and frost protection, the emergency open, privacy
and the window contact keep running. A hand icon in the shutter's row on the
dashboard shows how long the pause lasts. Here a shutter closed completely by
hand counts as a hand drive too.

With the other settings only **intermediate** positions count. A shutter closed by hand is simply
closed – exactly what the automation would have done – and opens in the
morning as usual. To hand shutters back right away, call
`shutter_pilot.resume_automation`.

## After a restart

Every position is stored, along with whether the automation or somebody else
drove there. Some cover integrations restore the wrong state after a Home
Assistant restart; if the reported position is more than 8 % off the stored
one, Shutter Pilot drives back to the stored position. A pending drive after
close survives the restart too (see the shutter settings above).

## Event

Every automated movement fires `shutter_pilot_cover_moved` on the event bus:

```yaml
automation:
  - alias: Notify when shutters close
    trigger:
      - platform: event
        event_type: shutter_pilot_cover_moved
    condition: "{{ trigger.event.data.position < 20 }}"
    action:
      - service: notify.mobile_app
        data:
          message: >
            {{ trigger.event.data.entity_id }} to
            {{ trigger.event.data.position }}% ({{ trigger.event.data.reason }})
```

Fields: `entity_id`, `position`, `tilt_position`, `reason`, `area_id`, `source`.

The [emergency open](#emergency-open) fires its own event, `shutter_pilot_emergency`, when it starts, ends and when shutters did not open (fields `active`, `since`, `sources`, `failed_covers`).

## Troubleshooting

For bug reports, the quickest route is the **settings export** in the panel's **Settings** tab: one report with every setting, the current sensor readings and the shading decision of this very moment – per shutter, with its reasoning. Copy it or download it and attach it to the forum post or issue. It contains only Shutter Pilot's own settings and the names of the entities you picked: no credentials, no location.

Diagnostics work as well: **Settings → Devices & Services → Shutter Pilot → ⋮ → Download diagnostics**. The file contains configuration, runtime state and sun data; home coordinates are redacted.

## Supported Languages

The Shutter Pilot panel automatically adapts to your Home Assistant language setting:

| Language | Code | |
|----------|:----:|---|
| Deutsch (German) | `de` | :de: |
| English | `en` | :gb: |
| Français (French) | `fr` | :fr: |
| Español (Spanish) | `es` | :es: |
| Italiano (Italian) | `it` | :it: |
| Nederlands (Dutch) | `nl` | :netherlands: |
| Dansk (Danish) | `da` | :denmark: |
| Svenska (Swedish) | `sv` | :sweden: |
| Polski (Polish) | `pl` | :poland: |
| Português (Portuguese) | `pt` | :portugal: |
| Norsk Bokmål (Norwegian) | `nb` | :norway: |

If your language is not listed, the panel falls back to English. Want to contribute a translation? PRs are welcome!

## Awnings

Since 2.12.0 there is a dedicated **Awnings** tab. An awning is not an upside
down shutter, even though the drive path is the same – two things are
fundamentally different, and both are covered here.

### It runs on no schedule

Clock times, brightness and sunrise/sunset do not move an awning. Only shading
extends it. Shading uses exactly the same rules as for shutters – sun
elevation, window direction, up to four extra conditions, shading season, hold
time – which is why an awning gets only *one* area: the one whose sun
protection should apply.

It therefore has just two positions:

| Position | Meaning | Default |
| --- | --- | --- |
| Rest position | retracted, when no shading is needed | 0% |
| Shading | extended to shade | 100% |

Window contact, lock protection, slats, alternative closing position, frost
position and automatic ventilation do not exist on an awning – the form does
not even show them.

### Wind, rain and frost protection

The part without which an awning controller is not safe to run.

All three sensors – wind, rain and temperature (frost) – are configured under
**Settings** and apply to every awning in the house.

For **wind**, a single awning may deviate: its own sensor (a balcony behind the
house sees a different wind than the terrace), or just its own thresholds (a
small folding arm awning has to come in earlier than a cassette one on the same
sensor). **Rain and frost are global only** – they fall the same way over the
whole house, and a second field for them would only be one more line to
overlook.

How it behaves:

* **Above the retract threshold** the awning comes in at once and must not
  extend again.
* **It is released** only below the second threshold **and** after a lockout
  (default 20 min for wind, 30 min for rain). A gust is over in twenty seconds
  – the awning still must not go straight back out. Every new exceedance
  restarts the clock.
* **Reaction is in seconds, not on the minute tick:** protection listens to the
  sensors directly; the minute tick is only the safety net.

> ⚠️ **Protection applies even with the switches off.** Master switch off, area
> automation off, awning automation off: it still retracts. This is a
> deliberate departure from the order that governs everything else. A
> protection that can be switched off by accident is not a protection –
> switching it off on purpose means removing the sensor.

**Dead sensor:** if the sensor reports `unavailable` or `unknown`, nobody knows
what the wind is doing. Extending is barred from the first second. An already
extended awning is pulled in only after a grace period (default 10 min) – a
sensor blinking out during a restart should not retract the whole house. Since
2.21.5 a sensor that is alive but whose numeric threshold was never entered
gets the same treatment – nothing can be decided there either, and the awning
must not silently be treated as if everything were fine.

**Inverted sensors.** If the rain or ice sensor reports danger the other way
round – a contact whose "off" actually means "wet", or a sensor whose "on"
actually means "warm" – this can now be entered directly under the sensor
field via the **"Invert meaning"** checkbox, since 2.21.5. Without it, the
natural reading still applies: "on" is danger.

### Extending further as the sun sinks

Optional, off by default. A high sun needs little projection; as it sinks, the
same area needs more. Two anchor points with a straight line between them:

```
Sun is high at 60°  →  extend to  60%
Sun is low  at 20°  →  extend to 100%
```

Plus a **minimum change** (default 10%). Without it the motor would run a few
percent every single minute – the surest way to wear out a drive.

### Retract at dusk, without an automatic re-extend

Its own sensor, independent of shading – since 2.22.0, in every awning's
form under **"Retract at dusk"**. The difference is deliberate: shading
extends and retracts as needed, whichever way the condition currently
points. This one only ever retracts – once it gets bright again, the awning
stays in until someone extends it by hand, or shading (if enabled) takes
over.

For a brightness sensor, "darker than" applies without a checkbox, exactly
like frost and ice protection – a value below the first threshold triggers,
release only above the second. A switch or binary sensor treats "on" as
dark, with the same **"Invert meaning"** checkbox as wind, rain and frost
protection, in case the sensor reports it the other way round.

The sensor belongs to the individual awning, not the area – unlike rain and
frost, which apply the same across the whole house. It respects the master
switch, the area automation and the awning's own automation (unlike the
weather protection, which deliberately asks none of them): a comfort
feature should not engage while someone has switched the automation off.

### Entities, service and event

| Kind | Name |
| --- | --- |
| Binary sensor | `binary_sensor.shutter_pilot_<name>_sperre` – on while extending is barred. Attributes: reason and remaining time |
| Switch | `switch.shutter_pilot_markise_<name>` – automation per awning (protection still applies) |
| Service | `shutter_pilot.retract_awnings` – retract every awning at once, no stagger. For an announced storm warning |
| Event | `shutter_pilot_awning_retracted` with `entity_id` and `reasons` – for your own notifications |

### Converting an existing shutter

If you set an awning up as a shutter first: pick the same cover entity in the
Awnings tab and a **"Convert to awning"** button appears. Window, slat and
closing settings are deleted rather than left behind, and the two positions are
set to the awning defaults.

### Drives without position feedback

Many awning motors only know open, stop and close. Shutter Pilot falls back to
`cover.open_cover` / `cover.close_cover` by itself there, and the export names
which of the two each of your positions ends up as – "it drives the wrong way"
cannot be answered from the positions alone, because which command means
"extend" is a property of the wiring.

Partial positions and sun tracking do not work on such a drive unless you give
it a **"My" position** (see the shutter settings above): the taught third stop
is the only intermediate position such a motor can reach. Without one, every
value from 50 % up becomes "fully extended" – that is logged once as a warning
and named in the export.


## Height and slats separately

A venetian blind that stays down all day and is steered by its slats needs to say, per state, "leave the height alone" or "leave the angle alone". With slats enabled, each of the three states (open, closed, shading) has a checkbox **Leave the height unchanged** next to its position, and each angle a checkbox **Leave the slats unchanged**. Ticked, the slider disappears and only the other half is driven. Both off (the default): the state drives height and angle exactly as before. Ticking both sends nothing for that state.

The alternative closing positions, the second shading position and a shading position from a helper entity keep their numbers. The group buttons and the services honour the setting too.

**Send the slats only after the height is reached** (off by default): many KNX actuators reset the slat angle after a height drive, so an angle sent together with the height is lost. With this option Shutter Pilot waits until the cover reports the height and sends the angle then, after three minutes at the latest. A new drive for the same cover replaces a waiting angle.

## Wind protection for venetian blinds

Venetian blinds stand more wind than awnings but not unlimited wind, and what "safe" means is different: not `position_open` (usually the lowered position with open slats) but up, with open slats. So the protection is a separate, opt-in setting on the shutter, in the section *Wind protection venetian blind* (shown once slats are enabled):

- **Wind protection for this blind** – off by default, nothing changes. On: when the wind sensor reports danger the blind drives to the **storm position** (default 100 %, slats 100 %) at once, bypassing the drive gap, the master switch and the automation switches – like the awning protection. While the storm lasts, **no automatic drive** starts for it (schedule, brightness, shading, ventilation, window contact). Hand drives, the dashboard buttons and the services stay possible. After the storm only the hold is lifted; nothing is caught up, the next planned drive applies.
- **Wind sensor for blinds** – under *Settings*, separate from the awning wind sensor, so blinds can have their own threshold. Either a wind speed sensor with an on and an off threshold, or an **alarm binary sensor** (`on` = storm), for example the one your weather station already provides. A blind can name its own sensor instead of the global one. The lockout after the last alarm defaults to 20 minutes.
- A sensor that reports nothing holds the blind from the first second and drives it up after the grace period, exactly like the awning protection.

### Lock entity

Any shutter can name a **lock entity** (`binary_sensor`, `switch` or `input_boolean`). While it is `on`, Shutter Pilot sends that cover nothing automatic – meant for an actuator's own wind lock or a "cleaning the windows" helper. Hand drives still work. The drive check does not count a locked cover as a failure and does not repeat the command. A restore after a window or door that closed under the lock is caught up once the lock ends (tick off *Catch up the restore after the lock* to leave the cover where it is). Nothing else is caught up. An entity that is missing or unavailable does not lock. The wind protection still drives the blind up through a lock.

## Roof windows

Since 2.20.0 there is a dedicated **Roof windows** tab. Behind it sits the very
same engine as for awnings – only the danger points the other way: an awning
has to come **in** when it blows, a roof window has to go **shut** when it
rains.

### It takes part in no schedule

Like an awning. Clock times, brightness and sun position do not move a roof
window, and there is no window contact, lock protection, slat angle or deferred
drive – the cover *is* the window.

It opens through the **conditions** of its area alone. Indoor temperature is
the usual one: "tilt above 24 °C, shut again below 22 °C". Sun height and
window direction can be switched off for that, leaving a pure condition
control. The area mode **No schedule** fits.

Three positions:

| Position | Meaning | Default |
| --- | --- | --- |
| Shut | the safe position – this is where the protection drives | 0 % |
| Airing gap | how far it opens while the conditions hold | 30 % |
| Wide open | for the manual open button only | 100 % |

### Rain, wind and frost protection

The same three sensors as for awnings, under **Settings**, with the same
mechanics: binary sensor, numeric value with switch-on and release thresholds,
or a list of states, plus a **lockout** per sensor. After the last drop the
window therefore stays shut for the configured time and only then opens again –
provided the condition still holds.

A rain sensor that stops reporting bars immediately and shuts after a grace
period. On a window that is the right direction: "I do not know" means shut.

For an Ecowitt weather station the **rain rate** is the value to use
(`sensor.*_rain_rate`, mm/h), not the daily total – that only counts up and
never comes back down after the rain.

> ⚠️ **Do not rely on this alone.** Between the first drop and the shut window
> sit the weather station, Home Assistant and the motor's travel time. In a
> sudden shower there is water in the room before the window is shut. A rain
> sensor **on the window itself** – Velux and Roto make them – shuts without
> that chain. Shutter Pilot is the comfort on top, not a replacement for it.

## Shade only on real sun and real warmth

Elevation and compass direction only tell you **where** the sun is – not whether it is actually shining, or whether it is warm enough to matter. In spring and autumn the solar warmth is usually welcome.

That is why each area can carry up to **four extra conditions**. Shading only runs while all of them hold:

| Source | Behaviour |
|--------|-----------|
| **Binary sensor or switch** (`binary_sensor`, `input_boolean`, `switch`, `schedule`) | Satisfied while it is `on`. No thresholds needed – the hysteresis lives in your sensor |
| **Numeric sensor** (lux, W/m², °C – `input_number` too) | Satisfied from "Shade above", releases only below "Release below" |
| **Text state** (`weather.*`, `input_select`, scrape sensor) | Satisfied when the reported state is one of those you picked. Several are allowed |

The gap between the two thresholds stops the shutters from bouncing when clouds pass. Leave "Release below" empty to use the same value.

**Helpers work just as well.** A house mode as an `input_select` (home / away / holiday), a cleaning-service flag as an `input_boolean` – both appear in the picker and need no template sensor. For a select helper the form offers its own options as buttons.

An empty field means no condition. An unavailable or broken sensor never blocks shading.

### Weather and forecast

Set your `weather.*` entity in the **Settings** tab. Shutter Pilot then fetches the daily forecast itself and provides three sensors:

| Sensor | Content |
|--------|---------|
| Forecast high temperature | expected daily high, as the source reports it right now |
| Forecast high today (peak) | the **highest** value reported today |
| Forecast condition | expected condition, e.g. `sunny` |

Pick any of them as an ordinary condition. A typical setup is **forecast high, shade above 24 °C** — so nothing is shaded on cool days and the sun warms the house.

**Which of the two temperatures?** A daily forecast is revised as the day runs, and most sources lower it once the peak has passed: at 21:00 "high for today" may read 25 °C on a day that reached 28 °C at three. For decisions taken during the day — shading — use the live value. For decisions taken in the evening — partial close, night ventilation — use the **peak**; it only rises until midnight.

An unreachable weather backend never blocks shading; the last known value is kept.

### Sensors with a text state

Conditions can compare **states** instead of numbers. That lets you use a `weather.*` entity or your own scrape sensor directly: simply pick the conditions that should trigger shading. For weather entities the standard conditions are offered as buttons.

### Shading season

Each area can be limited to certain months, e.g. April to September. Ranges may wrap across the new year, such as October to March.

A temperature condition usually makes this unnecessary: if the winter forecast stays below the threshold, no shading happens anyway.

### When a condition sensor drops out

A sensor without a value is ignored by the shading. With **“No shading without a sensor value”** (area, below the conditions, off by default) shading does not **start** then, for example right after a restart while the weather station has not reported yet. A running shading stays.

### Shading only during certain hours

Elevation, window direction, conditions and the shading season all describe
*the sun*. Sometimes the rule is about the household instead: "during the
school holidays the child's room has to stay dark until nine".

Two fields cover that, **each optional on its own**:

| Field | Meaning |
| --- | --- |
| Shade no earlier than | no shading before this time |
| Shade only until | released after this time |

So "only from 09:00" is a valid setting by itself; no upper bound is needed.
Configurable **per area and per shutter** – empty on the shutter means the
area's value applies. It is meant for the one room that needs a different rule.

Two things worth knowing:

* When shading ends at this boundary it is **released immediately**. The hold
  time does not apply – that exists for passing clouds, and a clock boundary
  does not come back within the hold.
* A window **across midnight does not exist**. If the second time lies before
  the first, the setting is discarded and logged, rather than silently read as
  a wrap-around.

> 💡 For "the shutter should **open** later in the morning" this is not the
> right field – use the area's **special-days sensor**, see below.

### Taking one shutter out of the shading

Sometimes a single window in an otherwise shaded room should never join in –
the desk at the north window, the door to the terrace, the aquarium. The
shutter form has a tick for it: **"Takes part in the shading"** (default: on).

Unticking removes **only the shading**. Schedule, ventilation and window
contact keep running, and the shutter opens in the morning like every other
one. If it happens to stand at the shading height when you untick it, it is
released rather than frozen there.

> 💡 The **automation switch** on the shutter is a different thing: it stops
> *every* automated drive, the morning opening included. It is meant for the
> broken actuator, not for "please do not shade this window".

### A second shading position

One shading position is a compromise: deep enough against the midday heat means
needlessly dark on a mild day. So **two** can be configured.

| Where | What |
| --- | --- |
| Area | the condition under which the second one applies |
| Shutter | the second position itself |

The same pairing as the alternative closing position. The condition is an
ordinary condition slot: a switch, a helper, a schedule, a number with
hysteresis or a list of states. While it holds, every shutter that has a second
position drives there – **including in the middle of a running shading run**,
not only next time. A shutter without a second position is unaffected.

If you need it continuous, point at an **entity** instead: an `input_number`, a
template sensor, anything reporting a number from 0 to 100. It wins over both
fixed positions. An unreadable value, or one outside 0–100, leaves the
configured position in force – shading that stops because a template blinked
would be the worse failure.

### Not opening at all – weekends, holidays, leave

The special-days sensor below shifts the *time*. Sometimes nothing should open
**at all**. Two settings per area cover that, both in the "Block opening"
section:

| Setting | For |
| --- | --- |
| Never open on a weekend | sleeping in rather than getting up later |
| Condition "do not open" | school breaks, leave, public holidays, working from home – whatever a helper knows |

**Both affect opening only.** Closing and shading keep running – otherwise the
house would stand open to the street all evening.

The weekend tick rides on the same notion of "weekend" as everything else in
Shutter Pilot: **if a special-days sensor is configured, that one decides.**
The tick therefore covers public holidays, school breaks and shift work too.

> 💡 **Sleeping in on Sunday but not on Saturday?** Create a workday sensor
> with `excludes: [sun]` and set it as the area's special-days sensor. Saturday
> then counts as a working day – weekday times apply – and only Sunday follows
> the weekend rule.

The condition takes whatever the other condition fields take: an
`input_boolean` (a holiday switch), a `schedule` helper, a select list, or a
numeric value with hysteresis. While it holds, the shutter stays down in the
morning. **An unreadable sensor never blocks** – the other way round every
shutter would stay down until somebody noticed, and there is no way around that
from inside the room.

**Make up a held-back opening** (tick in the same section, time and sun mode, off by default): if the condition ends while it is still daytime, the shutters open once. A sensor that reports nothing does not trigger it. Nothing is made up after a restart or after saving. Brightness mode needs no tick, it opens by itself on the next matching reading.

### Not closing yet – while somebody is in the room

The evening counterpart, in the area's **"Do not close yet"** section: while
the condition holds, the evening drive waits – for example a presence sensor in
the living room, so you can still look out into the garden.

| Setting | Meaning |
| --- | --- |
| Do not close while | presence sensor, TV switch, schedule helper, a number – the same options as every condition |
| Grace period | how long the condition must be over, default **5 minutes**. If somebody comes back it starts again |
| Close at the latest at | optional: the area closes anyway, even with somebody still there – against a presence sensor that hangs or falling asleep on the sofa. After midnight is possible (00:30), empty = no limit |
| Same as "Down latest" in the schedule | in sun and brightness mode: the time from the area's schedule applies instead, separately for weekdays and weekends. If there is none, the own time counts |

- Applies to time, sun and brightness mode, including "close at the latest at".
- The evening drive is **always made up** once the room has been empty long
  enough – also after midnight, but no longer once the morning has begun.
- The held drive survives a restart.
- **An unreadable sensor holds nothing back** – otherwise the house would stay
  open all night. Hand drives and services such as `close_group` are never affected.

### Opening later on holidays and school breaks

The **special-days sensor** per area (formerly "workday sensor") switches
between the weekday and weekend schedule. It applies in **all three modes** –
time, brightness and sun position.

That covers public holidays, vacation, shift work **and school holidays**. The
recipe for holidays:

1. Build a binary sensor that reports `on` while school is on – and `off` on
   holiday **and** weekend days
2. Set it as the area's special-days sensor
3. Set "weekend up" to `09:00` and **leave "weekend down" empty** (empty
   weekend values fall back to the weekday ones)

The shutter then stays down until nine during the holidays and closes in the
evening exactly as before.

**Let the evening follow the next day:** the field **Special-days sensor for the evening** takes a second sensor, for example "workday tomorrow". The weekend times then apply on the evening before a day off and the weekday times on Sunday evening, while the morning keeps following the first sensor. If the field is empty or the sensor unreadable, the evening follows the same day as the morning.

If this should apply to **one room only**: give that shutter its own **up
area** and keep the shared down area. Up and down areas may differ. Shading is
unaffected – that is decided by the down area.

### Turning shading on and off without touching the automation

Every area with sun protection enabled gets its own switch
`switch.shutter_pilot_sonnenschutz_<area>`, plus a switch on the dashboard card
right next to the status line.

It is deliberately **separate** from the area's automation switch: 35 °C today
and 20 °C tomorrow is a reason to stop shading. It is not a reason to keep the
shutters down in the morning. The only thing that came close before was the
shading season in whole months – far too coarse for a change of weather.

**Switching it off releases what is currently shaded**: the affected shutters
open. Leaving them put would be the worse half – whoever switches shading off
because it turned cool does not want to sit at half height until the evening.

### Two ticks for how shading behaves

Both live in the area's sun protection block, and both are **off by default**,
because they change how the shutters drive.

**Open again when the shading day ends.** Once the sun drops below the
configured range, the shutter otherwise stays at the shading height until the
evening schedule closes it. In sun mode that is minutes – in brightness and
time mode it can be hours, and then the whole afternoon is spent behind
half-closed shutters. Ticked, it opens straight away instead.

**Only shade what is already open.** Shading and opening are the same drive
command with a different number, so a shutter still closed for the night gets
*raised* to the shading height by the shading rule. Ticked, it stays down until
it has opened normally.

### Sensors per window instead of per area

Conditions can live on the **area** and on the **individual shutter**. The rule is simple:

> The area provides the default. Whatever is set on the shutter wins for that window.

The fallback works **per condition**, not all or nothing. A typical setup:

- **Area:** condition 1 = forecast high above 24 °C, applies to every window
- **South window:** condition 2 = brightness sensor at the south window
- **West window:** condition 2 = brightness sensor at the west window

Both windows inherit the temperature condition while keeping their own brightness sensor. A room temperature can be set per shutter the same way.

For a **text condition** — the weather situation, say — the form offers the states as buttons. With a `weather.*` entity those are Home Assistant's 15 standard conditions. An ordinary sensor only ever reports its *current* state, so the others can be typed in by hand there instead of waiting for the next rain.

Each window keeps its own hysteresis, so a cloud in front of one window does not release the shading of another.

## Drive by sun position, but not too early

In sun mode the computed moment can be clamped into a clock window:

| Setting | Effect |
|---|---|
| Up earliest 07:30 | In summer the sun rises at 5 a.m. – the shutters still wait until 07:30 |
| Up latest 09:00 | In winter daylight comes late – the shutter opens at 09:00 at the latest |

Weekends have their own values. Left empty, the weekday values apply. Empty fields generally mean no limit.

All times are local time — the timezone from your Home Assistant settings. The dashboard shows next to each drive time why it differs from the sun time: "· no earlier than 07:30" when a bound applies, or "· Presence: +4 min" with presence simulation enabled.

### By sun elevation instead of offset

The offset reaches ±60 minutes. With **“Drive by sun elevation instead of offset”** (area in sun mode, expert view) the area drives when the sun reaches a set elevation, separately for up and down (−90° to +90°, by slider or as a number). About 0° is sunrise or sunset, −6° the end of civil twilight. Time bounds and the random offset still apply. If the sun does not climb that high in the morning or does not sink that low in the evening (for example −18° in summer), **“Up latest”** or **“Down latest”** applies; without that time, sunrise/sunset plus the stored offset.

**By the clock in the morning, by dusk in the evening:** set “Open at sun elevation” to 90°, “Up latest” to the time you want and “Close at sun elevation” to −6°.

Below each slider the usual terms are available as buttons: golden hour (6°), sun on the horizon (0°), civil (−6°), nautical (−12°) and astronomical twilight (−18°). They only set the slider; any other value still works.

## Order of the shutters

The shutters of an area drive one after another in the order of the stored list, with the area's **delay between shutters** in between. That order used to be the order you created them in, with no way to change it. On the **Dashboard**, each area card has a button with a sort icon (administrators only, from two shutters up). Tick it and every shutter gets an arrow up and an arrow down; the order is saved a few seconds after the last click. The list on the **Shutters** tab stays alphabetical, the dashboard shows the real drive order.

- The order is the order of the whole list, because a shutter can belong to two areas. Moving one within an area leaves the others where they are.
- Saving reloads the integration, like every other save: the runtime markers ("counts as up/down") start from zero afterwards. That is why several clicks are saved together.
- **Areas** run at the same time, each with its own delay; the **minimum gap between drive commands** under *Settings* spaces them out across areas, in the order the areas are stored.

The **buttons on the dashboard** (Up, Down, Shading, Ventilate for an area or the whole house) now use the same delay as the automation: the larger of the area's delay and the minimum gap. Before 2.27.0 they sent all commands at once. *Stop* only waits for the minimum gap. Since 2.52.0 the sequence runs in Home Assistant instead of the browser: you may close the panel and the tablet may go to sleep. A second click replaces the running sequence, *Stop* also cancels the shutters still waiting, and a button in a shutter's own row takes that shutter out. Below the buttons you see how many are still waiting. Only a restart of Home Assistant ends a running sequence.

## Minimum gap between drive commands

Radio receivers — 433 MHz, HmIP and relatives — swallow commands that arrive at the same moment. The **per-area delay** only helps so far: it staggers the shutters *within* one area, but every area drives in its own task. When two areas start at the same time in the evening, their commands still collide.

The **Settings** tab therefore offers a **minimum gap between drive commands** (0–10 s). It applies at the single place every drive passes through — automated or manual — and spaces them out across all areas. Throttling here means waiting, not dropping: every shutter still gets its command, just one after another.

`0` disables the throttle; that is the behaviour before version 2.7.0.

## Verifying drives

Radio-driven shutters occasionally drop a command. Without a check nobody notices, and the integration keeps working with a position the shutter never reached.

The **Settings** tab therefore offers verification. After each automated drive, the position is checked after a configurable delay and the command repeated if needed.

On final failure the stored value is corrected and `shutter_pilot_cover_failed` is fired — with `entity_id`, `requested`, `actual` and `reason`:

```yaml
automation:
  - alias: Shutter not responding
    trigger:
      - platform: event
        event_type: shutter_pilot_cover_failed
    action:
      - service: notify.mobile_app
        data:
          message: >
            {{ trigger.event.data.entity_id }} is at
            {{ trigger.event.data.actual }}% instead of
            {{ trigger.event.data.requested }}%
```

Shutters that only report open/closed without a position are skipped automatically.

Since 2.47.0 this works without an automation of your own through **notifications** (next section).

## Notifications

Shutter Pilot sends a message to your phone when something goes wrong. Set it up under **Settings → Notifications** (expert view):

| Setting | Meaning |
|---|---|
| Send notifications | main switch, takes effect at once without saving. Also the entity `switch.shutter_pilot_benachrichtigungen`. Off by default |
| Recipients | Home Assistant notify services, for the Companion app `notify.mobile_app_…`. Several allowed |
| Drive failed | needs **Verify drives** and a shutter that reports its position |
| Protection drive for wind, rain or frost | awnings, roof windows and the wind protection of venetian blinds |
| Emergency open | once per trigger, plus a message when a shutter did not open |
| Protection sensor reports no value | wind, rain, frost or frost-lock sensor reports `unknown`/`unavailable`; once when it goes silent |
| Quiet from / until | nothing is sent in this time, except for the emergency open |
| Send test message | to the chosen recipients, even before saving |

At most one message per shutter and occasion per hour. Texts follow the Home Assistant language.

## Rooms with windows facing several directions

Elevation and compass direction normally apply to the whole area. If one window faces a different way than the others in the same room, enable **Own orientation** on that shutter and set its elevation and azimuth there.

South and west windows of the same room are then shaded at different times of day, without maintaining two areas with duplicated schedules.

## Closing only part way in the evening

To keep certain shutters from closing fully on hot evenings so the room can keep ventilating:

1. In the **area**, under *Partial closing*, set a condition — the obvious one is the **Forecast high today (peak)** sensor Shutter Pilot provides itself
2. Optionally a **second condition** — both then have to hold. A typical pair is “the day was warm” **and** “somebody is home”
3. On the relevant **shutters**, set a partial position, e.g. 50 %

Only shutters with a partial position deviate; all others close normally. A dead sensor counts as *not met* here, so the shutters close normally rather than standing part way open all night.

## Advent season

From the first Sunday of Advent to Epiphany the shutters behind the window decorations should not close fully at dusk. It is set in two places (expert view):

**On the area**, section *Advent season*:

| Setting | Meaning |
| --- | --- |
| Advent season for this area | Main switch, default off |
| Start / End (DD.MM.) | empty = first Sunday of Advent (computed every year) to 06.01.; may span the new year |
| Entity decides the Advent season | optional, replaces start and end. Switch, sensor or calendar: while on. Text sensor: when it reports Advent or Christmas, or exactly the states you enter. Not readable = start and end apply. An evening that began as Advent stays one until the close, even if the entity switches at midnight |
| In the evening | move the shutters to their Advent position – or don't move at all |
| Close fully at | time, with its own for weekends (empty = as on weekdays); times after midnight work |
| Or at once when this entity is on | e.g. a "bedtime" switch; with **Invert** it closes when the fairy lights go off |

**On the shutter**: *Takes part in the Advent season* and the **Advent position** (height and slats, each may be "unchanged"). Only shutters with the tick take part; the others close as always.

An evening goes like this:

1. The normal evening drive (time, brightness or sun) moves the participating shutters to the Advent position – or leaves them.
2. At the time (or when the entity switches) they close fully – to the normal, the partial or the frost closing position, whichever applies that evening.
3. Next morning everything opens as usual, and in the evening it starts again.

What takes precedence:

- **Frost protection** wins already in the evening – in frost they close to the frost position as usual.
- **A manual move** after the evening drive is the last word for the night; the late close is skipped.
- **An open window, privacy, automation switched off** hold the late close back until they are over.
- If the evening drive only comes **after** the late time (brightness, restart), it closes fully straight away.

In the season the dashboard shows 🎄 with the late closing time on the area card.

## Copying settings from another shutter

Configuring ten windows the same way should not mean typing the same thing ten times. The shutter form has a **Copy settings from** picker right below the name — choose a template, click **Apply**, done.

Copied are positions, slat angles, shading with geometry and conditions, frost and ventilation values, and the window settings.

Deliberately **not** copied is what makes a shutter itself:

- cover entity and name
- area for up and down
- window and tilt sensor

Those are exactly the fields that tell two otherwise identical shutters apart — copying them would leave you with the same window twice.

## Brightness mode with a sun bound

A thunderstorm in the afternoon pushes the lux below the threshold — and the shutters close in broad daylight. Clock windows only help so far, because sunset moves by hours through the year.

Brightness mode therefore offers two extra bounds:

| Setting | Effect |
|---|---|
| Down no earlier than X min. before sunset | Nothing closes before then, however dark it gets |
| Up no earlier than X min. before sunrise | Nothing opens before then |

Example: sunset at 21:10 with "60" means closing starts at 20:10 at the earliest. Both bounds apply **on top of** the clock windows — the tighter one wins.

Empty means no bound. The value `0` is not the same as empty — it means "exactly at sunset".

## Fixed time when the lux threshold is never reached

In the dark half of the year it stays overcast for days and the up threshold is never crossed. The clock windows do not help: they only **permit** a drive, they never trigger one.

Each area therefore has two deadlines that can be switched on:

| Setting | Effect |
|---|---|
| Open at the latest at | Opens at this time regardless of the brightness value |
| Close at the latest at | Closes at this time regardless of the brightness value |

Both are **off by default**. Switched on they run once a day, outside the clock windows as well. Each has its own weekend value; left empty, the weekday value applies.

What a deadline does **not** do: move a shutter that already went that way. If the lux value opened it in the morning, nothing happens at 09:00. Shading and a manual position still win, and a deadline that has already passed is not caught up after a restart.

## A stray sensor reading does not close the whole house

A brightness sensor talks nonsense now and then: a weather station rebooting reports 0 lx for a moment, a radio hiccup does the same. Without a countermeasure that single reading is a complete evening drive – at 15:12 in 21,000 lx, which is exactly how it happened.

Each area therefore has a **minimum time at the threshold** (minutes, default `0` = the first reading drives). Set, the lux value has to stay below the down threshold for that many minutes *in a row* before anything closes – and above the up threshold before anything opens. A reading in between that leaves the threshold resets the clock. If the sensor reports the same value for minutes on end at dusk, the wait still runs out: the minute tick re-checks the last known reading. 2–3 minutes are enough; real dusk lasts longer than that, a stray reading does not.

## Chasing clouds up and down

Sensor noise is already handled: separate on and off thresholds, hysteresis per condition, and only one movement per direction and phase. A drifting cloud is not noise though — it genuinely ends the condition, and the shutter opened right away.

The area therefore offers **Hold shading** (0–120 minutes). The shading stays up for that long even once the condition no longer holds. If the sun returns before then, the clock starts over next time.

Two things stay immediate on purpose:

- **Shading itself.** When the sun hits the window, the shutter should not wait an hour first.
- **The end of the day.** Once the sun drops below the configured elevation, shading is over and the normal evening schedule takes it from there, without delay.

`0` keeps the previous behaviour.

## Shading from brightness sensors alone

With brightness sensors around the house, elevation and compass direction are not needed — the sensor already knows whether the sun hits the window. No separate mode required:

1. Enable sun protection in the **area**
2. **Turn the compass direction off** — the azimuth is then not checked
3. **Turn "check the sun's height" off** — the elevation then plays no part at all
4. Add the brightness sensor as an **extra condition**, with a switch-on and a switch-off threshold

Brightness alone then decides. The two thresholds matter more here than elsewhere: they keep a passing cloud from releasing the shading right away.

Because conditions can be overridden **per shutter**, each window gets its own sensor while the rest of the settings stay in the area.

## Automatic ventilation

Ventilating used to be manual only — the dashboard button or the service. In the **area**, under *Automatic ventilation*, you can now say when it should happen by itself:

1. Enable **Ventilate automatically**
2. Name up to two conditions that **both** have to hold — e.g. a presence sensor "on" and a room temperature above 24 °C

While all conditions hold, the area's shutters move to their **ventilation position** (the same one used for a tilted window). When one drops out they move back to where they stood before — not to "open", which would be wrong at night.

Ranking when several things apply at once:

| Priority | Reason |
|---|---|
| 1. Window contact | reacts to what somebody physically did at the window |
| 2. Shading | heat comes first |
| 3. Automatic ventilation | only touches shutters that are otherwise sitting still |

With no condition configured nothing happens. Master, area and per-shutter switches apply as everywhere; switching the area off mid-ventilation still drives the shutter back rather than leaving it part way open.

## Frost protection or frost lock?

Two separate features that do not depend on each other:

| | Frost protection when closing | Frost lock |
| --- | --- | --- |
| Where | condition in the **area**, frost-protection position on the shutter under *Positions* | sensor under **Settings**, tick on the shutter under *Interlocks* |
| What happens | in the evening the shutter closes only to the frost-protection position, in the morning it optionally opens only to one of its own, everything else runs as scheduled | the shutter makes no automatic drive at all, optionally drives to one position once |
| What for | slats should not freeze to the frame | ice or snow: the motor should not run at all |

If you want only one of them, leave the other empty. With a temperature sensor both always ask "colder than"; there is no "Invert meaning" box for them, only for binary sensors and state lists.

## Frost protection

In frost a fully closed shutter can freeze to the frame. Leaving a gap prevents that:

1. In the **area**, under *Frost protection when closing*, set a condition — the obvious choice is the **Forecast low** sensor Shutter Pilot provides itself once a weather entity is configured
2. On the relevant **shutters**, set a frost position, e.g. 10 %

Unlike every other condition this one compares **downwards**: frost protection kicks in *below* the first value and stays on until the second is exceeded. The hysteresis keeps it from toggling around freezing point.

Frost protection wins over partial closing — protection beats comfort. Both apply in time, sun and brightness mode. A shutter without a frost position still closes fully, even when the area's condition is met.

**Frost protection when opening:** a shutter can freeze at the top just as well, for example a floor-length patio door that sits all the way in its box under snow. With **Set a frost-protection opening position** ticked on the shutter, in frost it only goes up to that position in the morning, e.g. 85 %, instead of fully up. The same condition as for closing applies – the one of the area that drives the shutter **up**. This covers the morning drive in time, sun and brightness mode, the catch-up after privacy and the release at the end of shading. The second opening stage and the insect guard wait while it freezes. If the frost ends during the day, the shutter stays at its position until the next drive.

## Frost lock

The frost protection above only shortens the evening drive. If you want **no driving at all** in frost – frozen slats, iced guide rails, snow on the louvres – use the **frost lock**:

1. Under **Settings → Frost lock for shutters** enter the outdoor temperature sensor and set the two thresholds, e.g. *lock below 2 °C, release above 4 °C*. A failed sensor never locks, otherwise a flat battery would stop the whole house for the winter.
2. On the **shutter** tick **Frost lock for this shutter**. Optionally a **position in frost** (and slats) it drives to when the frost sets in; without one it simply stays where it is.

While locked the shutter makes **no automatic drive**: no schedule, shading, ventilation, window contact, privacy, second opening or closing stage, insect guard or reference run. The one exception is the frost position, driven to once when the frost sets in. **By hand** (dashboard buttons, services, at the motor) everything always works.

With **Catch up after the frost** (default on) the shutter drives to where the schedule wants it now once released, for instance open in the morning. If it was driven by hand meanwhile it stays put; with an open window or the automation off nothing is caught up either. The frost position is not driven onto an open window, over privacy or against the storm guard; the lock still holds. The frost drive itself respects the master switch and the automation switches: with automation off the lock only holds still and does not drive. The hold survives a restart and a reload of the integration, so nothing is driven twice. A sensor that drops out during the frost does not end a running lock.

## Burglar protection

When the **front door is locked** and it is **dark** outside, selected shutters close before the regular closing time – meant for the patio door, floor-length windows and anything that can be reached from the garden.

**For the whole house** (Settings → Burglar protection):

| Setting | Meaning |
| --- | --- |
| Door lock | `lock`, alarm system ("armed" counts as locked), switch or binary sensor. Without one the feature is off |
| Applies below sun height | default 0° (sunset), −6° is the end of dusk |
| Waiting time | default 2 minutes, both ways: locking and unlocking briefly triggers nothing, and neither does coming home and locking again |
| Extra condition 1 and 2 | optional, for example presence or a light. All of them must be met |
| End in the morning with the opening | default off. On: the shutter opens at its area's planned opening (including “Up latest”), even if it is still dark and locked. The protection does not start again for it before noon, but does in the evening |

**Per shutter** (section Burglar protection): tick **Close for burglar protection** and set position and slats (default 0 %).

- **Open or tilted window:** the shutter waits until it is closed and has stayed closed for the waiting time. That needs a window contact. **Without one it also closes while somebody is outside** – the form warns about it. Mind that a closed contact does not tell whether somebody is still on the patio.
- **While the protection holds,** opening, sun protection and ventilation wait. The evening drive runs but stays at the burglar position: a frost, mild-evening or Advent gap only comes afterwards.
- **It ends by itself every morning** once the sun is above the set height, even if the door is still locked, and starts again in the evening. The shutters do not stay down for days.
- **When it ends** (unlocked or daylight), a missed opening is caught up, otherwise the shutter returns to its previous position. After the evening drive it stays down. If your shutters open in the dark in the morning, tick **End in the morning with the opening** or unlock the door for that – otherwise they open at daylight.
- **Priority:** burglar protection before privacy. Emergency open, wind protection, frost lock, the lock entity and a switched-off automation hold it as well. A manual drive is left alone.
- **If the lock stops reporting,** everything stays as it is; daylight still ends the protection. A restart changes nothing.

## Emergency open

A smoke detector goes off and the shutters have to be open, whatever the schedule, shading or window contact says. Emergency open drives them up and keeps the automation from closing them again.

**What happens.** As soon as one of the trigger entities reports `on`, every shutter drives fully open at once – also one that was closed by hand – with the slats at their open angle. "Fully open" is the end of the shutter's own scale (100 %, or 0 % where *open* is set below *closed*), not its configured open position, which may be a deliberate 80 %. While the emergency stands the shutters make **no automatic drive**: no schedule, shading, brightness, ventilation, window contact, privacy, second stage, insect guard or reference run, and no retry from the drive verification. Drives **by hand** (dashboard, group services such as `close_group`, at the motor) keep working and are not undone; `resume_automation` and `reference_run` skip the held shutters. Awnings and roof windows do not take part: an awning must not extend in a fire, and a roof window rests shut.

**Setup.** Under **Settings → Emergency open** pick one or more trigger entities (`binary_sensor`, `input_boolean` or `switch`). One counts as triggered when it reports `on`; a detector that is `unavailable` or `unknown` triggers nothing. *Test emergency open now* in the same place really opens everything – acknowledge it afterwards.

**Acknowledging.** The emergency is latched: it stays when the detector falls silent again, and it survives a restart and a reload of the integration. It ends only when it is acknowledged:

- **By hand**, always possible: turn off the switch `switch.shutter_pilot_notfalloffnung_ausgelost` (*Emergency open triggered*), press the button `button.shutter_pilot_notfalloffnung_quittieren`, use *Acknowledge* in the red banner of the panel, or call `shutter_pilot.emergency_reset`. Switch and button are global and can go on any dashboard. While a detector still reports, acknowledging is refused – the panel asks first, the service takes `force: true`.
- **Automatically**, with **Acknowledge automatically** ticked in the settings (default off): as soon as every trigger reports "off" again. A detector that dropped out does not count as reset. This only applies when detectors triggered it – one started by hand (service, switch, panel) is also acknowledged by hand.

Without that option nothing ends the emergency by itself, so the shutters stay open and the automation stays held until someone acknowledges.

After acknowledging nothing is caught up; the next scheduled drive applies. With **Resume automation after acknowledging** ticked the shutters instead drive straight to where the automation wants them now – the same as `shutter_pilot.resume_automation`.

**Starting by hand.** `shutter_pilot.emergency_open`, turning the switch on, or *Test emergency open now* in the panel. Calling it again opens once more, for example after a shutter was shut by hand; a second detector going off while it is latched does not.

**Leaving a shutter out.** On the shutter, under **Interlocks**, tick **Ignore emergency open** (default off). That shutter keeps following its automation.

**Reliability.** After 20 seconds Shutter Pilot checks every shutter and repeats the command, up to three times, for those that have not arrived. That does not depend on the drive verification, which is off by default. A shutter closed by hand after it had opened is left alone. If one still has not opened, `failed_covers` in the event names it. A latch found at startup opens everything once more, since a shutter may have been offline the first time; if the alarm is over by then and *Acknowledge automatically* is on, it is acknowledged instead.

This does not replace a certified fire-safety solution. Where shutters are part of an escape route, a hardware contact at the motor remains the more dependable addition.

## Planned

Requests that make sense but don't have code (yet) – gathered here instead
of scattered across issues and the forum, so they don't get lost among real
bug reports. A 👍 on the linked issue helps prioritization more than a new
comment.

- **Timed-drive position simulation for actuators without position feedback**
  (e.g. Jarolift controllers): instead of only falling back to
  `open_cover`/`close_cover`, approximate an intermediate position by timing
  the configured travel duration.
  [#11](https://github.com/fschubi/shutter_pilot/issues/11)

## Support me

Shutter Pilot is built in my spare time and is — and stays — free and open source. If it makes your day a little easier and you'd like to say thanks, I'd appreciate a coffee:

<a href="https://paypal.me/fschubi">
  <img src="https://img.shields.io/badge/PayPal-Donate-00457C?style=for-the-badge&logo=paypal&logoColor=white" alt="Donate via PayPal" />
</a>

Just as helpful and completely free: leave a ⭐, [report a bug](https://github.com/fschubi/shutter_pilot/issues), or contribute a translation.

## Minimum Requirements

- Home Assistant **2024.6.0** or newer

## License

MIT – see the [LICENSE](LICENSE) file for details.

### Slat changes by hand

Tick **Detect slat changes made by hand** on a venetian blind and an angle-only change (height unchanged) counts like a hand drive: pending catch-up drives and the window cycle are dropped, and the area's override setting applies. Our own drive's echo (within 8 %), a moving cover and the first 15 s after any height change are ignored, because some actuators briefly report wrong angles. Off by default.

On the dashboard every venetian blind with slats has two **slat buttons** (−10 % / +10 %) next to up, stop and down. Like the other row buttons they count as a hand move.

### Shading levels

Above the ordinary shading, an area can define up to **three more levels**, each with its own condition (binary sensor, number with on/off thresholds or text state – e.g. brightness 2,000 / 4,000 / 6,000 lx). Position and slat angle per level are set on each shutter (or "unchanged"). The **highest level that holds wins**, also against the second shading position. A **level hold time** (0–120 min, default 0) keeps a higher level after its condition drops, so a cloud does not make the blind chase between levels. The hold applies to measured values (brightness, temperature) only; a level behind a switch or text state ("TV on") ends at once. A shutter with no entry for a level skips it.

### Privacy position

Since 2.52.0 the starting position survives a restart and a save in the panel: when the privacy ends afterwards, the shutter still returns to where it stood before.

Give a shutter a **privacy entity** (bathroom occupied, light, switch or binary sensor). While it is on – or off, with *Invert* ticked – the shutter stands at its own **privacy position** and slat angle (or "unchanged"). That outranks the morning opening, shading and ventilation; the evening close keeps running – the height closes, the slats stay at the privacy angle and get the closing angle only when the privacy ends. When the privacy ends the shutter returns to its previous height or catches up a held morning opening, unless it was moved by hand in the meantime, or the evening close, a service or the end of the frost lock drove it – then it stays as it is, even when privacy and "closed" are the same height. While the evening close is still waiting for an open window, the shutter returns as usual. Nothing changes without an entity.

**Second privacy stage:** a **second privacy entity** with its own position and slat angle gives you a stronger stage, for example in a bathroom: light on only closes the slats (height unchanged), bathing or showering takes the blind all the way down. The second one takes priority, also over the sun position. When it goes off and the first is still on, the first applies again, original height included. Switched on after the evening close or a hand move it still drives, and afterwards returns to where the shutter stood before. It also works without a first entity.

**Second position when the sun is in front of the window:** with the box ticked, privacy uses its own position and slat angle while the sun stands in front of the window (sun height and compass direction of the area's shading), e.g. slats at 50 for watching TV but fully closed when the sun glares on the screen. It switches back when the sun moves on.

**Glare on the TV:** a TV (`media_player`) works as privacy entity too; playing, paused and idle count as on. If the shutter should only move against glare, tick the sun position and leave the privacy height "unchanged" – in this case that also works without slats. The shutter then stays put while you watch, drives to the sun position once the sun is in front of the window, and back afterwards.

### Pause shading after a hand move

Tick **Pause after a hand move** on an area (sun protection) and the shading leaves a shutter alone after you changed height or slats by hand, for as long as the sun is in front of the window. The pause ends when the sun leaves the window (direction, height, season, time window); a condition dropping out, such as a cloud, does not end it. Optionally with a longest duration in minutes. The evening drive still runs.

### Second opening stage

Tick **Second opening stage** on a shutter to split the morning in two: the ordinary opening stays as set (for example only the slats, height unchanged), and from the time you enter - and while an optional condition entity says "on", e.g. somebody home and fine weather - the shutter goes once a day to its second position. It only completes a morning drive that really happened and leaves the shutter alone after a hand move that day, with an open window, an active privacy position or while it is shaded.

### Second closing stage

The evening counterpart: with **Second closing stage** ticked the ordinary evening drive stays as set (for example height 0, slats 80 so some light still comes in), and later the shutter goes once a night to a second position (for example slats 60). Up to three triggers decide when, and whatever is set must all apply:

| Trigger | Example |
| --- | --- |
| Brightness sensor, at most N lx, dark for a while | 5 minutes at no more than 1 lx |
| Not before a time | 23:00 (also past midnight, e.g. 00:30) |
| Condition entity "on" | night mode, nobody up any more |

With none of them set the stage never runs. If it has already been dark long enough at the evening drive, it follows straight after. It only completes an evening drive that really reached the ordinary closed position - on a mild evening or in frost the shutter stays at its part-way position - and leaves the shutter alone after a hand move since the evening drive, with an open window or door, active privacy, a lock or the automation switched off. The morning opening resets it for the next night.

### Insect guard

Wasps like to nest in the boxes of venetian blinds that do not go fully up for a long time – a blind that spends all summer in shading, for instance. With **Insect guard** ticked the shutter goes briefly to its top stop once a day and straight back to where it stood, slats included. That includes coming out of shading.

| Setting | Default | What for |
| --- | --- | --- |
| Time window | 11:00–16:00 | when the run may come |
| Temperature sensor + "only from" | empty, 15 °C | only in wasp season, never in frost |
| Condition | empty | e.g. nobody home, so it disturbs no one. It drives while the condition is "on"; with *Invert*, while it is "off" (e.g. a "do not open" helper) |

The insect guard is skipped on a day the shutter was fully up anyway. It waits with an open window, active privacy, a lock, storm, frost lock, the frost-protection opening position or the automation switched off, and then comes later in the window. With an inverted scale (open = 0) it goes towards 0. A dead sensor holds it back.

### Reference run

Tick **Reference run** on a venetian blind and, at the set interval (default 30 days) and time (default 03:00), it drives once to its configured *open* position, then *closed*, then back to where it stood, slat angle included. That resets the count of a motor that is positioned by running time. The run waits for each position and is skipped (and retried the next day) if automation is off or the cover is locked, in a storm, in privacy mode or has an open window. The first run comes one interval after you switch it on. The service `shutter_pilot.reference_run` starts it for a named cover right away.

The time of day is adjustable (a night run is audible in the bedroom, so noon works as well). Optionally pick a **weekday** (runs on the first such day once the interval has passed) or a **day of month** (once a month on that day, 31 = last day; the interval then does not apply). **Drive to the real end stops** drives fully up (100 %) and fully down (0 %) instead of the blind's own open and closed positions, reversed for an inverted scale.
