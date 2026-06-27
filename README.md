# SJTU tennis court helper

This helper opens the SJTU sports booking page with your normal login state, waits until the configured release time, and clicks matching booking options. It does not bypass captchas, account limits, rate limits, or school rules.

## Current rules

- Run every day at `12:00:00`.
- Booking target date is release day plus 7 days.
- If the release day is Friday, try Hu Xiaoming tennis court, court 7, `07:00-08:00`.
- On other release days, try East tennis court or Hu Xiaoming tennis court, any court at `21:00-22:00`.
- `autoSubmit` is enabled, so the script will click a matching submit/confirm button when one is found. Captchas or other human verification still require manual action.

## First login

```powershell
cd C:\Users\27085\Documents\网球场地
.\run-login.bat
```

Log in manually in the browser. After the booking page is visible, return to PowerShell and press Enter. The login state is saved to `.auth/sjtu-state.json`.

## Start booking

```powershell
cd C:\Users\27085\Documents\网球场地
.\run-book.bat
```

Start it before noon. The script waits until the next `12:00:00`, opens the page 3 seconds early, and polls according to `config.json`.

## Install daily schedule

```powershell
cd C:\Users\27085\Documents\网球场地
.\install-daily-task.bat
```

This creates a Windows scheduled task that opens the dedicated booking browser every day at 11:50. If the school login expired, log in before the script starts booking at 12:00.

To remove it:

```powershell
.\uninstall-daily-task.bat
```

To see the latest run log, double-click `view-latest-log.bat`.

## Share the project safely

Double-click `share-project.bat` to create `SJTU-tennis-helper-share.zip`.
The ZIP excludes `.auth` and `logs`, which may contain private login state or activity details.

## Preview today's plan

```powershell
.\run-book.bat --print-plan
```

## Important tuning

The venue URLs in `config.json` currently use the known page URL as a placeholder. If East tennis court and Hu Xiaoming tennis court have different `#/Venue/...` ids, update the corresponding `url` fields after you identify them in the browser.
