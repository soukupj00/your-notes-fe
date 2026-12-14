# Get the app

YourNotes is not in an app store.
You open it in your browser, from your own server or without one to try it, and from there you install it, so it gets an icon and a window of its own.
A Device here means one phone, tablet or computer with the app installed.

## Try it without a server

You can use YourNotes right away at [your-notes-fe.vercel.app](https://your-notes-fe.vercel.app/), with no server and no account.
That copy is hosted by Vercel, a web hosting company, which serves the app's files; the Notes you write stay on your Device.
It works fully on that one Device, offline included, and you can install it from there as shown below.
That copy cannot sync, because only the app opened from your own server can.
To take your Notes along later, save a backup in Settings and import it into the app opened from your server.

## 1. Open it from your server

The app comes from the YourNotes server that someone in your household runs at home.
If nobody has set one up yet, start with the server's [quick start](https://soukupj00.github.io/your-notes-be/quick-start).
The [full setup guide](https://soukupj00.github.io/your-notes-be/setup) covers the other ways to set it up.
Both are written for people who are not programmers.

The easiest way to open the app on a new Device is a Pairing Link: a one-time link, shown as a QR code, that also signs the Device in.

- **Your first Device** opens the link the server prints when it first starts.
  You choose a username and password and become the Owner, the Account that looks after the server.
  The setup guide walks through it.
- **Each further Device of yours:** on a Device that is already signed in, open Settings with the gear icon at the top.
  Tap the card at the top that shows your initial and username to open the Account page, then tap "Add a Device".
  Scan the QR code it shows with the new Device's camera, then tap "Sign in".
  For a Device without a camera, such as a laptop, tap "Copy link" instead and open that link on the other Device.
- **Someone else in your household:** the Owner opens the Account page the same way and taps "Invite a member".
  The other person scans the QR code and chooses their own username and password.

A Pairing Link from the app works once and for ten minutes; if it runs out, ask for a new one.
With no signed-in Device at hand, you can also sign in with your username and password: open the app from your server, open Settings, and tap "Sign in" in the card at the top.

Once the app is open in the browser, install it.

## 2. Install it

### iPhone and iPad

1. Open the app in **Safari**.
   Other browsers on an iPhone or iPad install it the same way, through Share.
2. Tap the Share button, the square with an arrow pointing up.
   On newer iPhones it is in the menu behind the three dots.
3. Scroll down and tap **Add to Home Screen**, then **Add**.

YourNotes is now an icon on your home screen.

### Android

1. Open the app in **Chrome**.
2. Tap the menu, the three dots at the top right.
3. Tap **Install app** (on some phones it says **Add to Home screen**), then **Install**.

In **Firefox**, open the menu and tap **Install** (or **Add to Home screen**).

### Computer

- **Chrome or Edge:** click the install icon at the right end of the address bar, then **Install**.
  In Chrome it is a small screen with an arrow.
  When the browser allows it, the first page of Settings also shows "Install YourNotes" with an **Install** button.
- **Safari on a Mac:** choose **File**, then **Add to Dock**.
- **Firefox and other browsers:** the first page of Settings shows "Your browser may offer Install in its menu", with an **Install guide** button that leads to this page.
  Look in the browser's menu for an Install entry.
  If there is none, keep YourNotes open in a tab, where it works the same.

## Why the address matters

There is no server address to type into the app.
The app syncs with the server it was opened from, and that is how it finds your Notes.

So always open and install YourNotes from your own server's address.
A copy opened from any other address is a separate app with its own Notes, and those never reach your server.

## When the server is out of reach

The installed app keeps working when your server is switched off or out of reach, for example on a phone away from home Wi-Fi.
Your Notes are on the Device, and your changes wait until the server answers again.
One exception: a photo, recording or file added on another Device may be only a preview here until you download it, and that needs the server.
[How it works](./how-it-works.md#attachments-on-your-other-devices) explains why.
