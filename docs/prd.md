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
- **E-07. E-book CRUD**
- **E-08. Support for multiple file formats**
- **E-09. Metadata and fields**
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
- **E-19. Synchronize books**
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
- ...

#### E-03. Web interface
- ...

#### E-04. Interface settings
- Choose the theme: light, dark, or system
- Choose the interface language: English, Russian, Latvian or Latin
- Both choices are not synchronized between devices
- Pin fields for quick access


#### E-05. Themes
- ...

#### E-06. Plugins
- ...


#### E-07. E-book CRUD
- Create an e-book by uploading a file in a supported format
- Single: view; edit; delete
- List: browse the catalog; filter and sort by fields; search by title
- Download one, several or all e-books at once
- Mass edit: delete several e-books at once
- Each user has a storage limit: 15 GB for now

#### E-08. Support for multiple file formats
- Full support: pdf, epub, fb2
- Limited support: azw3, azw, mobi, djvu, txt, html/htmlz
- Limited support allows attaching the file, editing metadata (in the application, not in the file) and converting to a fully supported format

#### E-09. Metadata and fields
- E-book metadata
  - View and edit the values of an e-book's fields
  - View and change the cover
  - Mass edit: change the fields of several e-books at once
- Fields
  - Default fields: title, authors, language, publisher, year, ISBN, series, series number, description, tags, category, status
  - Custom fields: added by the user, or already present in the e-book file
  - A custom field has a type: text, long text, number, date, yes/no, select, list
  - Create a custom field, rename it, change its type, or delete it
  - A field is global (shown on every e-book) or local (shown only on the e-books with a value in it)
  - Disable a field, or block it so that it is also removed from new files
  - Mass edit: change the visibility of several fields, or disable, block or delete them at once
- Where values are kept
  - Values are written into the e-book's file where the format allows it
  - Category and status are kept only in the application, never in the file
- Field values
  - Browse the values of a field and the e-books that have them
  - Edit, merge and delete values
  - Add aliases to a value of a select or list field
  - Choose which languages the language field offers
  - Mass edit: merge or delete several values at once
- Category and status
  - Categories form a tree; an e-book has one category
  - Default statuses: - (empty), planned, reading, abandoned, finished
  - Edit the available statuses and set the default one

#### E-10. Empty e-book
- Create an e-book with no file attached
- Add metadata and a cover to it
- When attaching a file, choose between the metadata already saved and the metadata of the attached file

#### E-11. Additional files, variants and links
- Additional files: several files of one e-book, e.g. in pdf and fb2. They share the same metadata, and the user chooses which one is primary.
- Variants: sub-books under a base e-book, e.g. translations. The user chooses which metadata they inherit. They do not appear in the catalog.
- Links: plain links from an e-book to other e-books in the catalog

#### E-12. Catalog view customization
- ...

#### E-13. Single book view customization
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
- ...

#### E-19. Synchronize books
- ...

#### E-20. Synchronize reading progress
- ...


#### E-21. Metadata import from external catalogs
- ...

#### E-22. MCP connector
- The user connects their library to Claude
- Claude can read, edit and delete e-books; the user allows each of these separately
- Claude can read the content of the files

#### E-23. Synchronize with external cloud storage
- ...


#### E-24. E-book change history
- ...

#### E-25. Regular and Premium users
- ...

#### E-26. Other material types: YouTube, videos, articles
- ...
