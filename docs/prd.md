## 1. Problem

Learning resources end up scattered across unrelated places: e-books spread over several devices and cloud storage services, links in browser bookmarks, videos in a YouTube watch-later list or saved lecture playlists. The application solves this by keeping every learning resource in one place. It starts with e-books only.


## 2. Users

- Mainly people learning something, at an institution or on their own.
- Also fiction readers.


## 3. Non-functional requirements

- Runs on web (responsive), Android, Windows and Linux; optionally iOS and macOS.
- A collection is typically tens or hundreds of items.


## 4. Epics

#### Foundation
- **E-01. Authentication**
- **E-02. Desktop and mobile applications**
- **E-03. Web interface**
- **E-04. Interface settings**

#### Extensibility
- **E-05. Themes**
- **E-06. Plugins**

#### Books
- **E-07. E-book CRUD and catalog**
- **E-08. Support for multiple file formats**
- **E-09. Fields: metadata and properties**
- **E-10. Empty e-book**
- **E-11. Additional files, variants and links**
- **E-12. Catalog view customization**
- **E-13. Single book view customization**

#### Reading and content
- **E-14. Built-in e-book reader**
- **E-15. E-book content editing**
- **E-16. Word analysis**
- **E-17. File conversion**

#### Synchronization
- **E-18. Synchronize settings, plugins, themes**
- **E-19. Synchronize e-books**
- **E-20. Synchronize reading progress**

#### Integrations
- **E-21. Metadata import from external catalogs**
- **E-22. MCP connector**
- **E-23. Synchronize with external cloud storage**

#### Later
- **E-24. E-book change history**
- **E-25. Regular and Premium users**
- **E-26. Other material types: YouTube, videos, articles**


## 5. Features

#### E-01. Authentication
- Sign up with an email and a password, with mandatory email confirmation
- Sign up with Google Auth
- Log in and log out
- Reset the password
- Set or change the password
- Add several email addresses and one Google account to an existing user account
- Delete the account and all its data

#### E-02. Desktop and mobile applications
- Windows, Linux, Android
- Optionally macOS, iOS
- Work locally, without authentication or a server
- All books are kept in one folder that the user chooses

#### E-03. Web interface
- Works in desktop and mobile browsers
- Requires authentication
- Works only with the books synchronized to the application's server

#### E-04. Interface settings
- Choose the base color scheme: light, dark, or system
- Choose the interface language: system, English, Russian, Latvian or Latin
- Pin fields for quick access


#### E-05. Themes
- A theme changes the look of the whole interface
- A theme can support light mode, dark mode or both
- Search for themes in the store and download them
- Install a theme from a local file
- View the downloaded themes
- Switch between the downloaded themes
- Update and remove the downloaded themes
- Develop and publish one's own themes

#### E-06. Plugins
- The application is a core, and plugins add features to it
- Default fields are plugins that come with the application, and can be disabled too
- A plugin can add metadata and properties
- A plugin can add file formats
- A plugin can add metadata sources
- A plugin can add commands that the user runs on one or several books
- NOTE: possibly in the future, a plugin can add a custom catalog view and a custom single book view
- Search for plugins in the store and download them
- Install a plugin from a local file
- View the downloaded plugins
- Enable and disable the downloaded plugins
- Update and remove the downloaded plugins
- Develop and publish one's own plugins


#### E-07. E-book CRUD and catalog
- Create one or several e-books at once by uploading files in a supported format
- Edit the fields of the uploaded e-books before they are added to the catalog
- Single: view; edit; delete
- List: browse the catalog; filter and sort by fields; search by title
- Mass edit e-book fields and mass delete
- Download the files of one or several e-books at once

#### E-08. Support for multiple file formats
- Full support: pdf, epub, fb2
- Limited support: azw3, azw, mobi, djvu, txt, html/htmlz
- Limited support allows attaching the file, editing metadata (in the application, not in the file) and converting to a fully supported format

#### E-09. Fields: metadata and properties
- E-book fields are metadata (kept in the e-book's file where the format allows it) and properties (kept only in the application)
- Field types: text, long text, number, date (in different formats), yes/no, select, tree, tag, list, object
- Default metadata: title, cover (unique field type), authors, language, publisher, year, ISBN, series, series number, description
- Default properties: category, status
- Field list: view; mass edit; for each field, view all books that have it filled in
- Single field: view; edit; view its values; view all books that have it filled in
- Value list: view; mass edit (rename, merge, delete); for each value, view all books that have it
- Single value: view; edit; view all books that have it
- Default fields: enable and disable, except title
- Custom properties: create; edit; delete; any type except object
- Value aliases: an alias counts as its primary value in the value list, filters etc., but the e-book itself shows the alias
- Unknown metadata in added files: block or allow by default, with a list of exceptions
- Blocked metadata: delete it from the file, or keep it there without showing it

#### E-10. Empty e-book
- Create an e-book with no file attached
- Fill in its fields
- When attaching a file, choose between the metadata already saved and the metadata of the attached file

#### E-11. Additional files, variants and links
- Additional files: several files of one e-book, e.g. in pdf and fb2. They share the same fields, and the user chooses which one is primary.
- Variants: sub-books under a base e-book, e.g. translations. The user chooses which fields they inherit. They do not appear in the catalog.
- Links: plain links from an e-book to other e-books in the catalog

#### E-12. Catalog view customization
- Switch between the grid, list and tree views
- ...

#### E-13. Single book view customization
- Choose which fields and sections are shown, and in what order
- ...


#### E-14. Built-in e-book reader
- ...

#### E-15. E-book content editing
- ...

#### E-16. Word analysis
- ...

#### E-17. File conversion
- ...


#### E-18. Synchronize settings, plugins, themes
- Requires an account
- All installed plugins and themes, and their settings, are synchronized
- All settings are synchronized, except those of a specific device, e.g. language, active theme, base color scheme

#### E-19. Synchronize e-books
- Requires an account
- All e-books are synchronized, with their files, fields etc.
- Works offline; the changes are synchronized when the device is online again
- Each user has a storage limit: 15 GB for now

#### E-20. Synchronize reading progress
- ...


#### E-21. Metadata import from external catalogs
- ...

#### E-22. MCP connector
- Connect the library to any AI application that supports MCP, e.g. Claude or ChatGPT
- The AI can search the catalog and read the fields of e-books
- The AI can read the content of the files
- The AI can add, edit and delete e-books
- Reading fields, reading content, adding, editing and deleting are separate actions
- View the connected AI applications and disconnect any of them

#### E-23. Synchronize with external cloud storage
- Supports Google Drive, Dropbox and OneDrive
- Does not require an account in the application
- Synchronizes e-book files
- Synchronizes e-book fields etc., if enabled
- Synchronizes reading progress, if enabled


#### E-24. E-book change history
- ...

#### E-25. Regular and Premium users
- ...

#### E-26. Other material types: YouTube, videos, articles
- ...
