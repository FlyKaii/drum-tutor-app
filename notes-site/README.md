# Tangerine Notes

A note-taking site with an orange theme, coloured folders, a password manager that links to the text in your notes, and a Documents portal for opening files on your computer.

## How to open it

The whole site is one file, `index.html`, with its styling and code built in. Save it anywhere on your computer (rename it if you like) and double-click it. Opening it straight from your computer (not from a website) is what lets the browser open local files and folders.

Everything is saved in your browser on that computer. Use **Settings > Download backup** now and then. Without a master password, it's stored as plain text.

## Highlights

- **Notes:** each note has a title and a body. The cards show only the title.
- **Folders:** create them with any colour (presets or a custom picker).
- **Passwords from notes:** highlight text in a note, press the key button, and give it a title. The text stays highlighted. If you delete it from the note, it's removed from Passwords too (Undo or Ctrl/Cmd+Z brings it back).
- **File links in notes and the Documents portal:** paste a file's location. On click, choose **Open in app** or **Open file location**, and tick **Always do this** to skip the question next time.
- **Master password (optional):** encrypts everything stored in the browser (AES-256-GCM, key from PBKDF2-SHA256), shows a lock screen on every open, auto-locks after inactivity, and makes backups encrypted too. It can't be recovered if forgotten.
- **Settings:** bubbly interface fonts, fun note fonts, orange shades, blur passwords, reduce motion.

## About opening files

- Excel, Word and PowerPoint files open in their apps through Office's own `ms-excel:` / `ms-word:` / `ms-powerpoint:` links. The browser asks once for permission.
- Other files, like PDFs and images, open in the browser's viewer.
- **Open file location** opens the folder in a browser tab and copies its path, so you can paste it into File Explorer or Finder. A web page can't open File Explorer or Finder by itself.
