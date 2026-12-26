## 1. Problem

Learning resources end up scattered across unrelated places: e-books spread over several devices and cloud storage services, links in browser bookmarks, videos in a YouTube watch-later list or saved lecture playlists. The application solves this by keeping every learning resource in one place. It starts with e-books only.


## 2. Users

- Mainly people learning something, at an institution or on their own.
- Also fiction readers.


## 3. Non-functional requirements

- Runs on web (responsive), Android, Windows and Linux; optionally iOS and macOS.
- A collection is typically tens or hundreds of items.


## 4. Epics and stages

#### 4.1. MVP: simple e-book catalog

The application is a service; files are stored on the server.
Serves 2-5 test users.

- **E-01. Authentication.**
- **E-02. E-book CRUD.**
- **E-03. E-book organization.**
- **E-04. Support for multiple file formats.**
- **E-05. Metadata CRUD.**
- **E-06. Empty e-book.**
- **E-07. Additional files, variants and links.**
- **E-08. E-book grouping.**
- **E-09. Interface customization.**
- **E-10. MCP connector.**

#### 4.2. Extended e-book tool

The default changes: files are stored on the user's device and synchronized through the user's own cloud storage. Storage in the service remains available as a separate premium option.
Serves 2-10 test users.

- **E-11. Metadata import from external catalogs.**
- **E-12. Word analysis.**
- **E-13. Conversion.**
- **E-14. E-book content editing.**
- **E-15. Built-in e-book reader.**
- **E-16. Local working environment.**
- **E-17. Synchronization with the user's own cloud storage (Google Drive, Dropbox).**
- **E-18. Regular and Premium users.**
- **E-19. E-book change history.**
  - NOTE: detail this epic later.

#### 4.3. Application for full-fledged work with learning resources

- **E-20. Other material types: YouTube, videos, articles.**


## 5. Features

#### E-01. Authentication
- Sign up with an email and a password, with mandatory email confirmation
- Sign up with Google Auth
- Reset the password
- Change the password
- Log in and log out
- NOTE: adding several email addresses and one Google account to an existing user account moves to stage 4.2.

#### E-02. E-book CRUD
- Create an e-book by uploading a file in a supported format
- Single: view; edit; delete
- List: browse the catalog; filter and sort by metadata; search by title
- Download one or several e-books
- Each user has a storage limit: 15 GB for now

#### E-03. E-book organization
- Build a category tree
- Assign one category to an e-book
- Assign a status, with the default values: - (empty), planned, reading, abandoned, finished
- Edit the available status values and set the default one
- Organization data is never written to the file's metadata

#### E-04. Support for multiple file formats
- Full support: pdf, epub, fb2
- Limited support: azw3, azw, mobi, djvu, txt, html/htmlz
- Limited support allows attaching the file, editing metadata (in the application, not in the file) and converting to a fully supported format
- NOTE: until stage 4.2 limited support comes without conversion
- NOTE: review format support after stage 4.1.

#### E-05. Metadata CRUD
- View and edit an e-book's metadata (the file's metadata where the format allows it)
- Browse all metadata fields and their values
- Edit field values in bulk
- Fields are of two kinds: default (known to the application) and custom (added by the user, or already present in the e-book file). Both are editable, filterable and sortable.
- Default fields: title, authors, language, publisher, year, ISBN, series, series number, description, tags.
- A custom field is given a type: text, long text, number, date, yes/no, select, list
- Change the type of a custom field
- Add aliases to a value of a select or list field
- A field is global (shown on every e-book) or local (shown only on the e-books with a value in it)
- See which e-books have a value in a field
- View and change the cover

#### E-06. Empty e-book
- Create an e-book with no file attached
- Add metadata and a cover to it
- When attaching a file, choose between the metadata already saved and the metadata of the attached file

#### E-07. Additional files, variants and links
- Additional files: several files of one e-book, e.g. in pdf and fb2. They share the same metadata, and the user chooses which one is primary.
- Variants: sub-books under a base e-book, e.g. translations. The user chooses which metadata they inherit. They do not appear in the catalog.
- Links: plain links from an e-book to other e-books in the catalog

#### E-08. E-book grouping
- NOTE: complete this section after 4.1.

#### E-09. Interface customization
- Choose the theme: light, dark, or system
- Choose the interface language: English, Russian, Latvian or Latin
- Both choices are not synchronized between devices
- Pin fields for quick access

#### E-10. MCP connector
- The user connects their library to Claude
- Claude can read, edit and delete e-books; the user allows each of these separately
- NOTE: reading the content of the files moves to stage 4.2.
