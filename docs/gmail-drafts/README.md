# Gmail into the draft inbox (optional)

For **personal Gmail only**. It is off until you do these steps, and nothing in Dingus depends on it. University email can't use it: a university account usually blocks this, so use the Outlook switch in the phone app instead, or paste the email into the draft inbox.

A small script runs inside your own Google account every 30 minutes. It looks at new emails, throws away anything about codes, passwords or sign-ins, and keeps the ones with a date still to come. It keeps the subject, who sent it and up to 240 characters. It never changes, sends or deletes an email.

## Set it up (about 5 minutes, on the laptop)

1. Open <https://script.google.com> signed in with your personal Gmail, and click **New project**.
2. Click **Untitled project** at the top, call it `Dingus Gmail`, and click **Rename**.
3. Delete everything in the box. Open [`dingus-gmail.gs`](dingus-gmail.gs), copy all of it, and paste it in.
4. Click the cog (**Project Settings**) on the left and tick **Show "appsscript.json" manifest file in editor**.
5. Click **< >** (**Editor**) on the left, click **appsscript.json**, delete what's there, and paste in [`appsscript.json`](appsscript.json).
6. Press **Ctrl+S** to save.
7. Optional: to see what it would do first, click **dingus-gmail.gs** (or **Code.gs**) on the left, choose **tryOut** in the menu at the top, and click **Run**. It lists how many emails it would keep and their dates, and saves nothing. Google asks for the permission in step 9 at this point instead.
8. Click **dingus-gmail.gs** (or **Code.gs**) on the left, choose **turnOn** in the menu at the top, and click **Run**.
9. Google asks for permission. Choose your account. It says the app isn't verified, because it's your own: click **Advanced**, then **Go to Dingus Gmail (unsafe)**, then **Allow**.

You now have a separate Google calendar called **Dingus drafts**. Emails with dates turn up there without reminders. To see it in Dingus, add that calendar's private link in Dingus the same way as your other calendars.

**To stop it:** choose **turnOff** and click **Run**. To remove it for good, also delete the project, and remove `Dingus Gmail` at <https://myaccount.google.com/connections>.

## What you're allowing

Google only offers one permission for the way this script reads mail, and it covers **all** of your Gmail, including sending and deleting. The script doesn't do either, and you can read every line of it, but don't paste in changes from anyone you don't trust.

## Straight into Dingus's draft inbox (harder, not tried yet)

This signs in to Dingus's database as you, with your own Google sign-in, so the database rules stay exactly as they are. **It has only been tested against a stand-in, not with the real Google and Firebase.** Use the calendar way first.

1. Do the steps above.
2. Choose **showClientId** at the top, click **Run**, and copy the long address it prints (it ends in `.apps.googleusercontent.com`).
3. In the [Firebase console](https://console.firebase.google.com), open the Dingus project, then **Authentication**, **Sign-in method**, **Google**. Under the section for client IDs from other projects, paste it, click **Add**, then **Save**.
4. Back in the script, open **Project Settings**, scroll to **Script Properties**, and add:

| Property | Value |
| --- | --- |
| `MODE` | `firestore` |
| `FIREBASE_API_KEY` | `apiKey` from Firebase, Project settings, General, Your apps |
| `FIREBASE_PROJECT_ID` | `projectId` from the same place |

5. In Dingus, open **Settings**, find **Draft inbox**, and switch on **Gmail script**. While that's off, Dingus throws away what the script sends.
6. In the script, run **turnOn** again.

Never use a service account key file for this. It would skip the database rules, and anyone who got the file could read everything.

## Other settings (all optional, in Script Properties)

| Property | Normally | What it does |
| --- | --- | --- |
| `EVERY_MINUTES` | `30` | `15` or `30` |
| `QUERY` | `newer_than:2d -in:spam -in:trash -category:promotions -category:social` | Which emails to look at, as a Gmail search. `label:dates newer_than:2d` would mean only the ones you label |
| `CALENDAR_NAME` | `Dingus drafts` | The calendar to use |

## Staying inside Google's free limits

Checked against [Google's list](https://developers.google.com/apps-script/guides/services/quotas) on 24/12/2026, for a free Gmail account:

| Limit | Allowed | This script |
| --- | --- | --- |
| Time spent on timers | 90 minutes a day | 48 short runs at 30 minutes apart (96 at 15). Each looks at no more than 30 new emails |
| One run | 6 minutes | the same cap of 30 emails |
| Reading email | 20,000 a day | reads up to 50 conversations at once, in one batch |
| Fetching web addresses | 20,000 a day | none for the calendar, 2 a run for Dingus |
| Size of one saved setting | 9 KB | remembers the last 300 email ids, about 6 KB |

## For developers

Not connected to any build. `node source/test/gmail-dry.test.js` checks the trial run and what happens when Google refuses. `node source/test/gmail.test.js` checks the refusal list, dates, doubles and both ways of saving, with stand-ins for Google's services.
