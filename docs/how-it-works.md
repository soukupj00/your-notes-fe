# How it works

YourNotes is a notes app for your phone, tablet and computer.
You open it in a web browser and install it from there, so it gets its own icon and window like any other app.
This page explains where your Notes are kept, what the server at home adds, who can see what, and what happens when something goes wrong.
For what you can do in the app itself, see [Using the app](./using-the-app.md).

## Your Notes live on your Device

A Note is one thing you write in the app: a few words, a checklist, a drawing, a photo or a recording.
A Device is one phone, tablet or computer with the app installed.

Everything you write is saved on that Device first, inside the browser's own storage.
So the app opens at once, works with no internet connection, and is complete without a server.
When the editor says "Saved", it means saved on this Device.
When you sync with a server, a cloud icon shows instead whether the Note has reached the server too.

The first time you save a Note, the app asks the browser to keep its storage even when space runs low.
Settings shows whether the browser agreed, under "This Device" in "Sync and backup" ("Backup and storage" on a Device with no account).
If it did not, the browser may clear the app's storage on a full phone, so keep a backup (see [Backups](#backups)).

## The server at home

On its own, the app keeps your Notes on one Device.
To have the same Notes on your phone and your laptop, someone in your household runs the YourNotes server.
The server is a program that runs all the time on one machine at home, such as a Raspberry Pi, an old laptop or a home storage box.
It keeps the main copy of your Notes, passes every change on to your other Devices, and also hands out the app itself.

You open and install the app from your server's address, and that is how the app knows which server to sync with.
[Get the app](./get-the-app.md) explains why that address matters.

The server's site has a [quick start](https://soukupj00.github.io/your-notes-be/quick-start) and a [full setup guide](https://soukupj00.github.io/your-notes-be/setup), both written for people who are not programmers.

## People and Devices

Each person in a household has an Account of their own: a username and password on your server.
Nobody sees another person's Notes in the app.

- **The Owner** is the first person to sign in, the Account that looks after the server.
  Only the Owner can invite others.
- **A member** is anyone the Owner invited.
  If a member forgets their password, the Owner can give them a new one with "Set a new password", under Members on the Account page.
  Their Devices stay signed in.
  The Owner's own password is reset on the server itself, as [Look after your server](https://soukupj00.github.io/your-notes-be/look-after#forgot-the-owner-password) explains.
- **A Pairing Link** is a one-time link, shown as a QR code, that signs a Device in without typing a password.
  When the server first starts, it shows one for the Owner.
  After that, a signed-in Device shows one for your next Device, and the Owner shows one to invite a member.
  The links the app shows work once and for ten minutes.

The Account page is where you manage all this.
You reach it from the card at the top of Settings that shows your initial, your username and "Owner" or "Member".
It lists your Devices, the Notes you have shared, and, for the Owner, the members.

**A lost phone** can be signed out from any other Device: on the Account page, under Devices, tap "Remove" next to it.
It can no longer sync, and nothing else changes.
The Notes already on that phone stay on it, so the phone's own screen lock is what protects them.

## Syncing

Syncing means your Devices keep each other up to date through the server.
Change a Note on your phone, and a few seconds later the same change is on your laptop.

```mermaid
sequenceDiagram
    participant P as Your phone
    participant S as Server at home
    participant L as Your laptop
    P->>S: My changed Note
    S-->>L: Something changed
    L->>S: What changed?
    S-->>L: The new version
```

It happens on its own, with nothing to press: when you open the app, a moment after you stop typing, and whenever the server says something changed on another Device.

Settings shows when the last sync was and has a "Sync now" button, in "Sync and backup".

## Attachments on your other Devices

An Attachment is a photo, voice recording, video, drawing or file inside a Note.
To save space, a Device does not download every Attachment made elsewhere.
By default it gets a small preview of each one, enough to show the Note.
The full file comes down when you open the Note and tap the Attachment's download button.

Until then, an Attachment you have not downloaded says "Not on this device yet", and offline it cannot be opened.
To keep every Attachment on a Device, switch on "Keep every attachment" in Settings, "Sync and backup".
It uses more storage.

## When you are offline

Without internet, or away from home when the server can only be reached at home, the app works as usual.
New and changed Notes wait on the Device.
Settings, under "Sync and backup", then says "Offline. Changes wait on this Device." and how many changes are waiting.
As soon as the Device reaches the server again, it sends what waited and gets what changed elsewhere.
The one thing you cannot do offline is open an Attachment that is not on this Device yet (see above).

## When the same Note changed in two places

Sometimes the same Note is changed on two Devices before they could sync, for example on a phone without signal and on the laptop at home.
The app never throws either version away.
The version that reached the server first stays the Note.
The other one becomes a second Note next to it, a Conflicted Copy, titled with where it came from, for example "Groceries (conflict from Pixel 8, 2026-09-28)", and labelled "Conflicts".
A message says "1 conflict kept as a copy", and "Show" opens that label.

To sort it out, read both, copy anything you want to keep into one of them, and delete the other.

## Who can see what

- **Without a server,** your Notes never leave the Device.
- **With a server,** they go to your server and to your other Devices, and nowhere else.
  Nothing is sent to a company's computers, unless whoever runs the server chose to keep files in online storage or Notes in someone else's database, as [the server's site](https://soukupj00.github.io/your-notes-be/setup-backends) explains.
- **The person who runs the server can read what is on it.**
  Notes are not encrypted on the server, so in a household, run it yourself or let someone you trust run it.
  A member's Notes are separate from yours in the app, but not from the person who runs the server.
- **A Share Link** is a read-only link to one Note.
  It opens for anyone who can reach your server, signed in or not.

Who can reach your server depends on how it was set up:

| How the server is reached | Who can reach it |
|---|---|
| Tailscale, a private network between your own devices | Only devices signed in to your Tailscale account, and anyone you share the machine with there |
| Your own domain name, such as notes.example.com | Anyone on the internet can reach the sign-in page and open a Share Link |
| Only at home | Anyone on your home network |

## Backups

**On a Device:** in Settings, "Sync and backup" ("Backup and storage" on a Device with no account) has "Export a backup".
It saves a `.zip` file with every Note, label and Attachment.
Keep it somewhere other than the Device, for example on a USB stick or in a folder you already back up.

"Import a backup" puts a `.zip` back.
It adds the backup's Notes, labels and Attachments to what is on the Device and deletes nothing.
A Note that is already on the Device is replaced by the backup's version, so the import first offers to save a backup of what is there now, unless the Device holds nothing yet.
With an account, everything the import brings is then synced to the server like any other change.
Your choices in Settings, such as the theme, the language and the editor's buttons, belong to the Device and are not in a backup.

**On the server:** one command copies everything the server holds into a folder: every Account, Note, label, Attachment and Share Link.
That is a different thing from the app's backup, which holds one Account's Notes, made on one Device.
If the machine breaks, a server backup puts everything back, and your Devices sync with it again.
Keep it as safe as the machine itself.
[Look after your server](https://soukupj00.github.io/your-notes-be/look-after#back-up) shows how to make one, and how to make one every night.

## Privacy

- **Nothing goes to anyone else.**
  The app opened from your own server makes no request to any company: no ads, no analytics, and even its fonts ship inside it.
- **Signing out erases the Device's copy.**
  "Sign out" is on the Account page.
  Your Notes stay on the server and come back when you sign in again.
  If some changes have not reached the server yet, the app stops and offers to sync first or save a backup.
- **On a Device that is not signed in, "Delete all data" empties it.**
  It is at the bottom of "Backup and storage", and it removes every Note, label and Attachment, and your choices in Settings, so the app starts again as if just installed.
  It first offers to save a backup of your Notes.
  If the Device still holds an account's Notes, it warns that changes that have not reached your server are lost.
  A signed-in Device is cleared by signing out instead.
- **A Reminder goes to your calendar.**
  It carries the Note's title and a link back to it, never the rest of the Note; an untitled Note lends its first few words as the title.
  See [Using the app](./using-the-app.md#reminders).
