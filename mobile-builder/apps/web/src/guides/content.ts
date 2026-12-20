export type Guide = { slug: string; title: string; summary: string; group: "Basics" | "Building" | "AI" | "Server"; body: string };

export const GUIDES: Guide[] = [
  {
    slug: "start",
    group: "Basics",
    title: "Your first app",
    summary: "From an empty panel to an app on your phone.",
    body: `
The panel works in four stages: you **design** an app, **publish** the design, **build** an installable file once, and **install** it on a phone. After the first install you rarely need to build again. Changes you publish reach the phone the next time the app opens.

## Make the app

1. Open **Apps** and choose **New app**. Give it the name people will see under the icon.
2. The app opens on the **Design** tab. Drag components from **Insert** onto the phone, then change them in the panel on the right. The [design guide](/guides/builder) covers this in detail.
3. Press **Publish** at the top. Until you do, your changes are a draft that only you see in the panel.

## Get it on a phone

4. Open the **Build** tab. Pick how to build:
   - **EAS Cloud** if you have an Expo account. Easiest, and your server does no heavy work. See [Build with EAS](/guides/eas).
   - **Gradle only** if you don't want an Expo account. Your server does the build. See [Build on this server](/guides/server-build).
5. Choose **Test APK** and start the build. The log appears live under the build.
6. When the build says **Finished**, press **Download**, then follow [Install on a phone](/guides/install).

> You only need a new build when you change something the phone itself must know: the app name, icon, package, Android versions, or permissions. Layout, text, colors, screens and data all update by publishing.
`,
  },
  {
    slug: "builder",
    group: "Basics",
    title: "Designing screens",
    summary: "Insert, arrange, size and style components.",
    body: `
The **Design** tab has three areas. On the left is a narrow rail that opens a drawer, in the middle is the phone, and on the right is the inspector for whatever you selected.

## The left rail

- **Insert** lists every component. Drag one onto the phone, or click it to add it inside the selected container.
- **Layers** shows the screen as a tree. Use it to select things that are hard to click, such as an empty stack.
- **Screens and app** holds the screen list, the bottom tabs, the app color and dark mode.
- **Data** is where you create data sources: a local table stored on the phone, or a REST address that returns JSON.

Click the active rail button again to close the drawer and give the phone more room. The drawer edge can be dragged wider.

## Layout

Containers hold other components. **Vertical stack** puts children top to bottom, **Horizontal row** puts them side by side, and **Columns** makes a grid. In a grid, set **Spans** on a child to make it cover two or more columns, for example a wide chart above two small cards.

With a container selected, the **Layout** section of the inspector sets the gap between children and how they line up (start, center, end, spread out).

## Size and spacing

The **Size** section sets width (auto, fill, pixels or percent) and height (auto, pixels or a minimum height). **Auto** lets the content decide. While you edit, the phone shows the measured size on the selected component.

**Spacing** sets padding (inside) and margin (outside). **Appearance** sets the background, corner radius, border and opacity.

## Keys

- **Ctrl+Z** and **Ctrl+Shift+Z** undo and redo.
- **Ctrl+S** saves the draft.
- **Ctrl+C** copies the selected component, **Ctrl+X** cuts it, and **Ctrl+V** pastes it. A pasted component goes inside the selected container, or right after the selected component. It works across screens and between apps: data sources the component uses come along when the other app doesn't have them yet.
- **Ctrl+D** duplicates the selected component.
- **Delete** removes the selected component. **Esc** clears the selection.

## Lists and data

A **List** repeats one template for each row in a data source. Inside the template, a text can show a field with \`$item.title\`. Charts and **Stat** cards read the same sources and can sum, count or average a field.

To add records from the app, put **Text field** components inside a **Form** and give the form's button the action **Create record**.

## Phone and tablet

The toolbar above the phone switches between phone and tablet frames. Columns can have a different count on tablets, which you set with **Columns on tablets** on the grid.

## Design JSON

Every design is stored as JSON. You can see and paste it under **App info**, in the **Design JSON** section. It's useful for backups and for moving a design to another server, but you never need it for normal work.
`,
  },
  {
    slug: "icon",
    group: "Basics",
    title: "App icon and splash screen",
    summary: "Replace the default icon and the screen shown while the app opens.",
    body: `
New apps use a placeholder icon. Open the app's **Icon & splash** tab to use your own logo.

## Set the icon

1. Under **App icon**, drop your logo on the box or press **Choose image**. PNG, JPG, WebP and SVG work. A square image of 512 px or more looks sharpest.
2. Pick the **Icon background**. It fills the space around the logo.
3. Move **Logo size** until it looks right in the previews. If your image is already a finished icon with its own background, set it to 100%.
4. Check the three previews. Android phones cut icons into different shapes, so keep the important part of the logo away from the edges.

## Set the splash screen

The splash screen shows while the app starts, and stays until the design has loaded.

1. Leave **Use the logo** ticked, or untick it to upload a different image, such as a wordmark.
2. Pick the **Background** color, and a separate one for dark mode if you like.
3. Set **Image width**. Around 200 dp suits most logos.

## Apply it

Press **Save icon and splash**, then start a new build on the **Build** tab. The icon and splash are part of the installed app, so publishing a design doesn't change them.

> On Android 12 and newer, the system draws the splash itself: your image appears in the middle, inside a circle, on the background color. Small, simple logos look best there.

To go back to the placeholder, press **Use the default icon** and build again.
`,
  },
  {
    slug: "rest-api",
    group: "Basics",
    title: "Connect a REST API",
    summary: "Read, create, update and delete records on your own server.",
    body: `
An **API source** lets lists, tables, charts and forms in the app work with data on your own server instead of on the phone. The app speaks plain REST with JSON.

## What the app sends

| What happens in the app | Request | Body |
|---|---|---|
| A list, table or chart opens | \`GET {address}\` | none |
| A form button with **Save the form** | \`POST {address}\` | the form fields as JSON |
| A button with **Update this row** | \`PUT {address}/{id}\` (or \`PATCH\`) | the fields you set |
| A button with **Delete this row** | \`DELETE {address}/{id}\` | none |
| A button with **Call the API** | any method, any path | the fields you set |

\`{id}\` is the row's ID. Every request sends \`Accept: application/json\`, and requests with a body send \`Content-Type: application/json\`, plus any headers you add.

## Set it up

1. Open the app's **Design** tab, then the **Data** panel on the left rail.
2. Type a name such as \`products\`, choose **From an API**, and press **Add**.
3. In **Address**, put the list address, for example \`https://api.example.com/products\`. It must be https: Android blocks plain http.
4. If your API needs a key, add it under **Headers**, for example \`Authorization\` = \`Bearer abc123\`.
5. Press **Test the list request**. The panel calls the API from the server and shows the status code, the time, and how many rows it found.
6. If it says *No list*, click one of the suggested paths. For an answer like \`{"data": {"items": [...]}}\` the path is \`data.items\`.
7. Press **Use these fields** so the inspector knows which fields exist.
8. Select a list or chart on the phone and choose this source in its settings. Then **Publish**.

> The builder preview doesn't call your API, so lists from an API look empty there. The test result and the running app show the real data.

## IDs

The app uses the field \`id\` by default. If your API calls it something else, such as \`_id\` (MongoDB) or \`product_id\`, put that in **ID field**. Inside list rows you can always use \`$item.id\`.

## PUT or PATCH

**Edit with** decides how updates are sent. **PUT** replaces the whole record, so send every field. **PATCH** sends only the fields you set on the button. Most modern APIs accept PATCH for partial edits.

## Different paths

Under **Paths, query and retries** you can change each request:

- **Read list**, **Create**, **Edit**, **Delete**: a path added to the address, such as \`/search\` or \`/{id}/archive\`, or a full https address.
- **Wrap sent data in**: some APIs expect \`{"data": {...}}\` (Strapi, for example). Type \`data\` here.
- **Query parameters**: added to every request, such as \`limit=50\` or \`apikey=...\`.
- **Timeout** (default 20 seconds) and **Retries** (default 2).

## The Call the API action

For anything that isn't plain create, update or delete, give a button the action **Call the API**:

- **Method**: GET, POST, PUT, PATCH or DELETE.
- **Path**: added to the source address. \`{item.id}\`, \`{item.field}\`, \`{form.field}\` and \`{params.field}\` are filled in, for example \`/orders/{item.id}/pay\`.
- **Data sent**: fields and values. A value can be \`$form.note\` (a text field), \`$item.price\` (the current row) or fixed text. \`12\`, \`true\` and \`null\` are sent as a number, true and null. \`0812\` stays text.
- **On success**: a short message to show.

After a POST, PUT, PATCH or DELETE succeeds, lists on the screen reload by themselves.

## How status codes are handled

| Answer | What the app does |
|---|---|
| **200, 201, 202** | Success. JSON is read; plain text is accepted too. |
| **204, 205** | Success with no body. |
| **301, 302, 303, 307, 308** | Follows the redirect to the new address by itself. |
| **304** | Uses the copy it already has. The app sends \`If-None-Match\` when your API gives an \`ETag\`. |
| **300 and other 3xx** | Error: there's no single address to follow. |
| **400, 422** | Shows *The server rejected the data*, with your API's message. |
| **401, 403** | Shows that sign-in or the key is wrong, or the action isn't allowed. |
| **404** | Shows *Not found*. |
| **409** | Shows *Conflict*, with your message. |
| **408, 429** | Waits and tries again (respects \`Retry-After\`), then shows a message. |
| **500, 502, 503, 504** | Tries again up to 2 times, then shows *The server had a problem*. |
| No connection, timeout | Tries again, then shows *Can't reach* or *took too long*. |

Retries only happen for GET, PUT and DELETE. POST and PATCH are never repeated by the app, so a record is never created twice by accident.

The message comes from your API when it sends one in a common shape: \`message\`, \`error\`, \`error.message\`, \`detail\`, \`errors[0].message\`, or Laravel-style \`errors: {"title": ["is required"]}\`. In a list, the message appears in place of the rows. After a button, it appears as a short message at the bottom of the screen.

## A server that works with the defaults

Any framework works as long as it follows these routes. A minimal example in Express (it uses PATCH for edits, so set **Edit with** to PATCH):

\`\`\`
app.get("/products", (req, res) => res.json(products));
app.post("/products", (req, res) => { const p = { id: nextId(), ...req.body }; products.push(p); res.status(201).json(p); });
app.patch("/products/:id", (req, res) => { const p = find(req.params.id); if (!p) return res.status(404).json({ message: "No such product" }); Object.assign(p, req.body); res.json(p); });
app.delete("/products/:id", (req, res) => { remove(req.params.id); res.status(204).end(); });
\`\`\`

Laravel \`Route::apiResource('products', ProductController::class)\` and most generated REST backends (Supabase REST, json-server, Strapi, NestJS CRUD) follow the same pattern.

## Keys and safety

Headers and query values are built into the published design, and anyone who has the app can read them. Only use keys meant for public apps (read-only keys, keys limited by domain or app, row-level rules). Keep secret server keys on your server and expose a small API of your own instead.
`,
  },
  {
    slug: "workflows",
    group: "Building",
    title: "Workflows: buttons that call your API",
    summary: "Check input, call your own API, then show a success or failure pop-up, by dragging blocks.",
    body: `
A **workflow** is a list of steps a button runs when it is tapped, or a field runs when it is filled or scanned. You build it by dragging blocks, the same way you build a screen. The steps run on the phone; your data and rules stay in **your own API**, on your own server.

## 1. Add your endpoints

Open the builder, then **API endpoints** in the left bar.

1. **Base URL**: the address of your API, for example \`https://api.yourshop.com\`.
2. **Headers for every call**: for example \`Authorization\` = \`Bearer {{app.token}}\` (see *Login token* below).
3. **New endpoint**: give it a name (\`checkItem\`), a method (\`GET\`) and a path (\`/items/{code}\`). A name in braces is filled in by each workflow.
4. **When is it a success?** HTTP 2xx always counts. Many APIs answer 200 with \`{"status": false}\`; tick **and body field** \`status\` equals \`true\` for those.
5. **Run test** with an example value. Pick *Success message* in the list above the answer, then click \`"message"\` in the answer: the path is filled in for you. Do the same for the failure message and the data.

## 2. Check a field when it is filled or scanned

Select the text field (or the QR scanner), then **Check the value → Add a check**. Drag **Call API** in, choose \`checkItem\`, set the path value \`code\` to **form › Data lama** with the **+** button, and type \`lama\` in **Save result as**.

On the phone: when the user leaves the field, presses Enter or scans a code, a spinner shows in the field, then ✓ with the API's message, or ✗ with its error. What the check saved (\`lama\`) can be used by every button on the same screen, for example \`{{lama.data.id}}\`.

## 3. Build the button's workflow

Select the button, then **Use a workflow**. A list of templates opens: pick the closest one (send a form, check an old value then save a new one, log in, ask then delete, work out a total), or **Start empty** and drag blocks in yourself. Your endpoints are listed at the top of the blocks, and **New endpoint** adds one without leaving the workflow.

Move around the flow like in a design tool: drag the empty background or scroll, hold **Space** and drag anywhere, and use **Ctrl + scroll** (or the − / + buttons) to zoom. **Fit** shows the whole flow. A block with something missing shows it in orange.

**Save** keeps your changes, **Cancel** or **×** (or Esc) closes without saving, and Ctrl+Z / Ctrl+Shift+Z undo and redo inside the workflow.

| Block | What it does |
|---|---|
| Validate input | Required, length, number range, format, must differ from or match another field. A failed rule shows in red under the field and stops the workflow. |
| Call API | Calls an endpoint. Fill path values, body and query by picking values. **Save result as** keeps the answer for later blocks. |
| If / Else | Yes and No each get their own blocks. *“hasil succeeded”* uses the endpoint's success rule. |
| Set or calculate a value | Puts a value in a form field, a variable, or the app (kept after the app closes, like a token). Tick **Calculate** to work out sums like \`{{form.qty}} * {{form.price}}\`. |
| Save data in the app | Adds, changes or deletes a row in one of the app's data sources, on the phone or through your API. |
| Success / failure / toast | A pop-up with a title and a message, for example \`{{hasil.message}}\`. |
| Ask to confirm | “Are you sure?”. Cancel stops the workflow. |
| Go to screen, Go back, Clear form, Refresh lists | What happens next. |
| For each item, Wait, Stop here, Other action | Loops, pauses, stopping, and the older one-step actions. |

Click a block to change it on the right. Drag blocks to reorder them, or into the Yes or No side. **List** at the top shows the same workflow as a list with up and down buttons.

### Example: old code and new code

1. **Validate input**: \`dataBaru\` required, at least 3 characters, must differ from \`dataLama\`.
2. **Call API** \`updateData\` (\`PUT /items/{id}\`): \`id\` = \`{{lama.data.id}}\`, body \`kodeLama\` = \`{{form.dataLama}}\`, \`kodeBaru\` = \`{{form.dataBaru}}\`. Save as \`hasil\`, *Keep going if it fails*.
3. **If / Else**: \`hasil\` succeeded.
   - Yes: **Success** pop-up *Berhasil* with \`{{hasil.message}}\`, then **Clear form**.
   - No: **Failure** pop-up *Gagal* with \`{{hasil.error ?? Coba lagi nanti}}\`.

\`?? text\` shows the text when the API sends no message.

## 4. Loading

With nothing selected, the right side shows **While it runs**: a spinner in the button (default), a loading pop-up with your text, or nothing. The form is locked while a workflow runs, so it can't be sent twice.

## 5. Test it before you build

**Run workflow** sends real requests to your API through the Gumoba server and lists each block: the request, the answer, the branch taken, and the pop-up that would show. Tick **Run the field checks first** to fill values like \`lama\` the way the phone does.

The test goes through your Gumoba server, which blocks private and local addresses. To test an API on your own network, set \`HTTP_TEST_ALLOW_PRIVATE=true\` for the server.

## Values you can pick

| Value | Means |
|---|---|
| \`{{form.name}}\` | A field on the screen (its “Saves as” name) |
| \`{{lama.data.id}}\`, \`{{lama.message}}\`, \`{{lama.error}}\` | A saved API result |
| \`{{user.email}}\` | The signed-in Google user |
| \`{{app.token}}\` | A value saved in the app |
| \`{{item.id}}\`, \`{{params.id}}\` | The list row, or what the screen was opened with |
| \`{{now}}\`, \`{{today}}\` | Date and time |

## Login token

Anything typed into the app's headers is inside the app, so anyone can read it. For a real login: a login screen's button calls your \`login\` endpoint, then **Set value → The app**, name \`token\`, value \`{{login.data.token}}\`. Every call then sends \`Bearer {{app.token}}\`. A sign-out button sets \`token\` to empty.

## Plain http

\`http://\` addresses work (the app allows them only when you use one), but anyone on the same network can read the traffic. Use https for real users.
`,
  },
  {
    slug: "devices",
    group: "Basics",
    title: "Devices and Android versions",
    summary: "Phone or tablet, orientation, oldest Android supported.",
    body: `
The **Devices** tab controls what the phone build allows. These settings need a new build to take effect.

- **Devices**: phone only, tablet only, or both. Tablet support lets the app use the wide layout.
- **Orientation**: portrait, landscape, or follow the device.
- **Oldest Android supported**: the lowest version the app installs on. The default, Android 7 (API 24), is the lowest that Expo SDK 58 supports and covers almost every phone still in use.
- **Target Android**: the version the app is tested against. Google Play requires a recent target for new apps and updates. The panel warns you if the target is too old for Play.

The Expo SDK and React Native versions are fixed by the server. The panel shows them for reference.
`,
  },
  {
    slug: "eas",
    group: "Building",
    title: "Build with EAS",
    summary: "Expo account, access token and project ID, step by step.",
    body: `
EAS is Expo's build service. You can let Expo build on their servers (**EAS Cloud**) or run the same process on your own server (**EAS on this server**). Both need the three things below.

## 1. Create an Expo account

Sign up at [expo.dev](https://expo.dev/signup). The free plan is enough to start. Its monthly build limit for EAS Cloud is listed on [expo.dev/pricing](https://expo.dev/pricing). EAS on this server doesn't count toward it.

## 2. Make an access token

1. On expo.dev, open your account menu, then **Account settings**, then **Access tokens**.
2. Choose **Create token**, name it something like *mobile builder*, and copy it. Expo shows it only once.
3. In this panel, open **Settings**, paste it into **Expo access token**, and press **Save**.

One token works for all your apps.

## 3. Link each app to an EAS project

Each app in the panel needs its own project on expo.dev, with the **same slug**.

1. In this panel, open the app, then **App info**. Note the **Slug**, for example \`kas-toko\`.
2. On expo.dev, choose **Projects**, then **Create a project**. For the slug, type exactly the slug from step 1.
3. Open the new project. Its overview page shows the **ID**, a long code like \`3f6c1a2e-....\`. Copy it.
4. Back in **App info**, paste it into **EAS project ID** and press **Save app info**.

> If the slug on expo.dev and the slug here differ, the build stops with *"Slug for project identified by extra.eas.projectId does not match"*. Create the project again with the right slug, or ask for a new app here with a matching name.

## 4. Build

1. Open the **Build** tab, choose **EAS Cloud**, then **Test APK**.
2. Start the build. The log shows Expo's queue position, then the build steps.
3. When it finishes, the **Download** button gets the APK from Expo. You can also find every build on expo.dev under the project.

The first build creates an Android signing key and stores it on expo.dev. Every later build uses the same key, which is what lets phones install updates over the old version. Don't delete it there.

> If the first build fails with *"Generating a new Keystore is not supported in --non-interactive mode"*, create the key once by hand: on any computer with Node.js, run \`npx eas-cli@latest credentials\`, sign in, choose Android, then the project, then **Set up a new keystore**. Then start the build again from the panel.

## Play Store

For Google Play, build **Play Store bundle (AAB)** instead of a test APK. Upload the AAB in Play Console. Play re-signs it with its own key, so the key on expo.dev becomes your upload key.
`,
  },
  {
    slug: "server-build",
    group: "Building",
    title: "Build on this server",
    summary: "Install the Android SDK and use Gradle or EAS on the server.",
    body: `
Two modes build on your own server: **Gradle only**, which needs no Expo account, and **EAS on this server**, which uses your Expo account but doesn't count toward Expo's build limit. Both need the Android SDK on the build worker.

## Start the worker

The worker runs only when you start it with the build profile. On the server, in the project folder:

\`\`\`
cd /root/mobile-apps/mobile-builder
docker compose --profile build up -d --build worker
\`\`\`

**Settings** shows the worker as **Online** within about 15 seconds.

## Install the Android SDK

1. Open **Settings**. In the build worker card, press **Install Android SDK**.
2. The download is about 3 to 4 GB and takes a few minutes. Progress appears in the card.
3. When the card says **Installed**, Gradle and EAS-on-server builds are ready.

The SDK lives in a Docker volume, so it survives restarts and updates. **Remove** frees the space again.

## Memory

A Gradle build of a React Native app needs a lot of memory. On a 4 GB server, keep at least 8 GB of swap and avoid running two builds at once. If a build dies with *"Gradle daemon disappeared"* or exit code 137, the server ran out of memory. Check swap with \`free -h\`.

## Gradle only vs EAS on this server

| | Gradle only | EAS on this server |
|---|---|---|
| Expo account | Not needed | Needed |
| Signing key | Debug key | Your key from expo.dev |
| Good for | Testing on your own phones | Real releases and Play Store |

An APK signed with the debug key installs fine for testing, but a phone can't update it to a version signed with a different key. Uninstall it first when you switch.
`,
  },
  {
    slug: "install",
    group: "Building",
    title: "Install on a phone",
    summary: "Get the APK onto an Android phone.",
    body: `
1. Press **Download** on a finished build. The file is named after the app, for example \`kas-toko-20261207-684ba07c.apk\`.
2. Move the file to the phone. Any way works: a USB cable, Google Drive, a chat message to yourself, or open this panel in the phone's browser and download it there.
3. On the phone, tap the file. Android asks to allow installs from this source the first time. Allow it for the app you used to open the file (Files, Chrome, Drive).
4. Tap **Install**.

> If Android says *"App not installed"* when the app is already on the phone, the new file is signed with a different key. Uninstall the old app first. This happens when you switch between **Gradle only** and an EAS mode.

After the app is installed, publishing a design is enough. The app picks up the new version when it next opens.
`,
  },
  {
    slug: "google",
    group: "Building",
    title: "Google sign-in and Drive backup",
    summary: "Let users sign in with Google and keep a copy of their data in Google Drive.",
    body: `
With this turned on, the app can show a profile card with the user's Google photo, name and email, and back up the phone's data to the user's own Google Drive. The backup goes into a hidden app folder: the user can't see or change the file in Drive, and the app can't see any of their other files.

It takes about 15 minutes the first time. You need a Google account, the app's **Android package** (from **App info**), and one finished build.

## 1. Create a Google Cloud project

1. Open [console.cloud.google.com](https://console.cloud.google.com) and sign in.
2. In the project picker at the top, choose **New project**. Name it after your app and press **Create**. Make sure the new project is selected.

## 2. Turn on the Drive API

Only needed for Drive backup.

1. Open **APIs & Services**, then **Library**.
2. Search for **Google Drive API**, open it and press **Enable**.

## 3. Set up the sign-in screen

1. Open **Google Auth Platform** (search for it in the top bar) and press **Get started**.
2. Fill in the app name and a support email. For **Audience**, choose **External**. Add your contact email and finish.
3. Open **Data Access**, press **Add or remove scopes**, and tick the one ending in \`/auth/drive.appdata\`. Save. Google lists it as non-sensitive, so it doesn't need Google's review.
4. Open **Audience**. While the app is in **Testing**, only the test users you add here can sign in. Add your own Gmail and anyone testing with you. When you're ready for everyone, press **Publish app**.

## 4. Create the Web client

The app needs this ID even though it isn't a website.

1. Open **Clients**, press **Create client**, and choose **Web application**. Any name works. Press **Create**.
2. Copy the **Client ID**. It ends in \`.apps.googleusercontent.com\`.
3. In the builder, open the app's **Design** tab, then **Screens and app**. Under **Sign-in and backup**, tick **Sign in with Google** and paste it into **Web client ID**.
4. Tick **Back up to the user's Google Drive** if you want backups, and **Back up by itself once a day** if you want them automatic.
5. Press **Add a settings screen** for a ready-made screen with the profile card, the backup card and a sign-out row. Then **Publish**.

## 5. Build, then register the build's SHA-1

Google only accepts sign-in from an app whose package and signing key it knows. The signing key is identified by its SHA-1.

1. Start a build on the **Build** tab and wait until it finishes. Turning on Google sign-in needs a new build anyway.
2. Under the **Download** button, the build shows **SHA-1** followed by its start. Click it to copy the whole value. It looks like \`5E:8F:16:06:...\`.
3. In Google Cloud, open **Clients**, press **Create client**, and choose **Android**.
4. Paste the **package name** exactly as it appears in **App info** (for example \`app.builder.kas_toko\`) and the **SHA-1**. Press **Create**.
5. Wait about 5 minutes, install the build on a phone, and sign in.

> Each signing key needs its own Android client. Builds from **Gradle only** use one debug key; EAS builds use your key on expo.dev; apps installed from Google Play are re-signed by Google. When you publish on Play, open the **App integrity** page in Play Console (use its search box) and add the **App signing key** SHA-1 as another Android client.

## Build the screen yourself

Instead of **Add a settings screen**, you can put the pieces anywhere:

- **Profile card** (Insert, Account): the signed-in user, or a **Sign in with Google** button.
- **Drive backup** (Insert, Account): **Back up now** and **Restore** buttons with the time of the last backup.
- **Menu row** (Insert, Content): an icon on a soft square, a title, a note, and an arrow, like a settings list. It can show a warning line in red or a pill such as *Plus*.
- **Section title**: the small label above a group of rows.
- Button actions **Sign in with Google**, **Sign out**, **Back up to Drive** and **Restore from Drive**.

To ask everyone to sign in before using the app, tick **Ask to sign in before the app opens**.

## What gets backed up

Everything stored **On the phone** (the local data sources), as one file per app. Data from an API already lives on your server, so it isn't copied. **Restore** replaces the phone's data with the copy in Drive after asking first.

## If it doesn't work

| Message | What to do |
|---|---|
| Google rejected this app. The package name or SHA-1 does not match | The Android client is missing this build's SHA-1, or the package name differs. Check both, then wait 5 minutes. This is Google's \`DEVELOPER_ERROR\`. |
| Access blocked, or the app isn't available | The app is in **Testing** and this account isn't a test user. Add it under **Audience**. |
| The Google Drive API is turned off | Do step 2 in the same Google Cloud project. |
| Drive access was not allowed | The user unticked Drive on Google's screen. Sign out and sign in again. |
| Google sign-in is not set up in this app build | Build again after turning sign-in on. |
| Google Play services is missing | The phone has no Google Play (some emulators and phones sold without Google). |
`,
  },
  {
    slug: "mcp",
    group: "AI",
    title: "Connect AI with MCP",
    summary: "Let Claude, Cursor or VS Code design apps for you.",
    body: `
This panel has an MCP server. MCP is the standard way AI tools such as Claude, Cursor and VS Code reach outside programs. Once it's connected you can type something like *"make an app to track shop sales with a dashboard and a form to add sales"*, and the AI writes the design into your panel.

## What the AI can do

| Tool | What it does |
|---|---|
| \`get_design_guide\` | Reads the design format and every component |
| \`list_apps\`, \`create_app\` | Lists apps, makes a new one |
| \`get_design\`, \`save_design\` | Reads and replaces an app's design (saved as a draft) |
| \`validate_design\` | Checks a design before saving |
| \`publish_app\` | Publishes the draft to installed apps |
| \`start_build\`, \`get_build\` | Starts an Android build and reads its status and log |

It can't delete apps, see your keys, or change settings.

## 1. Create a token

1. Open **Settings** and find **AI tools (MCP)**.
2. Type a name for the tool you're connecting, for example *Claude Code laptop*, and press **Create token**.
3. Copy the token. It's shown only once. The ready-made snippets in the same card already include it, so you can copy those instead.

Make one token per tool or computer. If a laptop is lost, revoke just that token.

## 2. Connect your tool

The server address is your panel address plus \`/api/mcp\`, for example \`http://202.155.18.138:3000/api/mcp\`. Settings shows the exact one.

### Claude Code

Run this in a terminal (Settings gives you the line with your token filled in):

\`\`\`
claude mcp add-json gumoba '{"type":"http","url":"http://YOUR-SERVER:3000/api/mcp","headers":{"Authorization":"Bearer mb_xxx"}}'
\`\`\`

Add \`--scope user\` at the end to make it available in every folder. Start \`claude\`, type \`/mcp\`, and *gumoba* should show as connected.

> The shorter form \`claude mcp add --transport http gumoba URL --header "Authorization: Bearer mb_xxx"\` also exists, but some Claude Code versions drop the header. The JSON form above avoids that.

### Cursor

Open **Settings, MCP, Add new MCP server**, or edit \`~/.cursor/mcp.json\`:

\`\`\`
{
  "mcpServers": {
    "gumoba": {
      "url": "http://YOUR-SERVER:3000/api/mcp",
      "headers": { "Authorization": "Bearer mb_xxx" }
    }
  }
}
\`\`\`

### VS Code (Copilot agent mode)

Create \`.vscode/mcp.json\` in your folder. VS Code uses \`servers\`, not \`mcpServers\`:

\`\`\`
{
  "servers": {
    "gumoba": {
      "type": "http",
      "url": "http://YOUR-SERVER:3000/api/mcp",
      "headers": { "Authorization": "Bearer mb_xxx" }
    }
  }
}
\`\`\`

Open Copilot Chat in **Agent** mode, and the tools appear in the tools list.

### Claude.ai, Claude Desktop and the Claude mobile app

These connect from Anthropic's servers, not from your computer, so the panel must be reachable on the internet with **https** and no port number. Set up a domain first with the [HTTPS guide](/guides/https). Then:

1. In Claude, open **Customize, Connectors**, then **Add custom connector**.
2. Name it *Gumoba*. For the URL, paste the **connector URL** from Settings. It looks like \`https://builder.yourdomain.com/api/mcp/t/mb_xxx\`.
3. Leave the OAuth fields empty and press **Add**.

The connector URL holds the token, because Claude connectors can't send a custom header. Treat that URL like a password, and revoke the token in Settings if it leaks. On the free Claude plan you can add one custom connector.

### Claude Desktop without a domain

Without https, Claude Desktop can still connect through a small bridge that runs on your computer. You need Node.js installed. Open **Settings, Developer, Edit config** and add the snippet from the panel's Settings, which looks like this:

\`\`\`
{
  "mcpServers": {
    "gumoba": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "http://YOUR-SERVER:3000/api/mcp/t/mb_xxx", "--allow-http"]
    }
  }
}
\`\`\`

Restart Claude Desktop completely (quit it from the tray, not just the window).

## 3. Ask for something

Good first prompts:

- *"List my apps in mobile builder."*
- *"Read the design guide, then create an app called Kas Toko with a dashboard showing today's sales total, a list of sales, and a form to add a sale. Validate it, save it, and publish."*
- *"In Kas Toko, change the main color to dark blue and add a chart of sales per day."*
- *"Start a test APK build of Kas Toko with gradle and tell me when it's done."*

After the AI saves, open the app in the panel to see and fine-tune the result. Everything it does shows up there, and you can undo by pasting an older design under **App info, Design JSON**.

## If it doesn't connect

- **401 or "Invalid or missing MCP token"**: the token is wrong, revoked, or the tool didn't send the header. Try the connector URL form (with \`/t/\` and the token) instead, which works in every tool.
- **Claude.ai says it can't reach the server**: the URL must be https on port 443 and reachable from the internet. An IP address with \`:3000\` won't work there.
- **Tools appear but saving fails**: the AI's design had errors. Ask it to call \`validate_design\` and fix what it reports.

## API keys in Settings

The Anthropic, Gemini and OpenAI keys in Settings are stored for a planned AI generator inside the panel. Nothing uses them yet. MCP doesn't need them, because the AI runs in your own Claude, Cursor or VS Code subscription.
`,
  },
  {
    slug: "https",
    group: "Server",
    title: "Domain and HTTPS",
    summary: "Put the panel behind a domain with a free certificate.",
    body: `
With a domain and https, the panel works with Claude connectors, browsers stop warning about downloads, and you don't need to remember the port.

## 1. Point a domain at the server

At your domain provider, add an **A record**, for example \`builder\`, pointing to the server's IP. After a few minutes, \`ping builder.yourdomain.com\` should answer from that IP.

## 2. Install Caddy

Caddy is a web server that gets and renews the certificate on its own. On the server, run these commands from Caddy's official install guide:

\`\`\`
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg
sudo chmod o+r /etc/apt/sources.list.d/caddy-stable.list
sudo apt update
sudo apt install caddy
\`\`\`

## 3. Configure it

Replace the contents of \`/etc/caddy/Caddyfile\` with:

\`\`\`
builder.yourdomain.com {
    reverse_proxy localhost:3000
}
\`\`\`

Then reload it and open the web ports:

\`\`\`
sudo systemctl reload caddy
sudo ufw allow 80,443/tcp
\`\`\`

Open \`https://builder.yourdomain.com\`. The first visit can take a few seconds while the certificate is issued.

## 4. Tell the panel its new address

Edit \`.env\` in the project folder:

\`\`\`
PUBLIC_URL=https://builder.yourdomain.com
PUBLIC_API_URL=https://builder.yourdomain.com
\`\`\`

Restart with \`docker compose up -d\`. Apps you build after this point load their design from the new address. Apps built before keep the old address, so build them again once.

> When everything works over https, you can close port 3000 and 4000 to the outside so the panel is only reached through Caddy.
`,
  },
  {
    slug: "update",
    group: "Server",
    title: "Updating and backups",
    summary: "Install a new version without losing data.",
    body: `
## Back up first

The database holds every app, design and build record. Save a copy before an update:

\`\`\`
cd /root/mobile-apps/mobile-builder
docker compose exec db pg_dump -U builder builder > backup-$(date +%F).sql
\`\`\`

To restore, run \`docker compose exec -T db psql -U builder builder < backup-2026-12-07.sql\` on an empty database.

## Install the new version

1. Upload the new \`mobile-builder.zip\` to \`/root/mobile-apps\` (with MobaXterm, drag it into the file panel on the left).
2. Unpack it **inside \`/root/mobile-apps\`**, without \`-d\`. The zip already contains the \`mobile-builder\` folder, so this replaces the old files in place:

\`\`\`
cd /root/mobile-apps
unzip -o mobile-builder.zip
bash mobile-builder/scripts/update.sh
\`\`\`

3. In the browser, press **Ctrl+F5**. The version at the bottom of the sidebar should match the one the script printed. The **System** page shows the version of the panel, the server and the build worker, and warns when they differ.

> Don't use \`unzip -o mobile-builder.zip -d mobile-builder\`. That puts the new files one folder deeper (\`mobile-builder/mobile-builder\`), and the running app stays on the old version. The update script detects this and tells you how to fix it.

Your \`.env\`, the database, built files and the Android SDK are kept, because they live in Docker volumes or aren't in the zip.

> Always run \`docker compose\` from inside the project folder. From anywhere else it answers *"no configuration file provided"*.
`,
  },
  {
    slug: "media",
    group: "Building",
    title: "Pictures, video, music and web pages",
    summary: "Upload files to the app, and use the media components and ready-made login blocks.",
    body: `
## Upload a file

1. Add an **Image**, **Video** or **Music / audio** component. They are under **Content** and **Media** in **Insert**.
2. In the panel on the right, press **Upload** and choose the file. It goes into this app's media library.
3. To use a file you uploaded before, press **Library** and pick it. You can also paste a link that starts with https://.

| Kind | Files | Largest |
|---|---|---|
| Picture | PNG, JPEG, WebP, GIF | 5 MB |
| Video | MP4, WebM | 40 MB |
| Sound | MP3, M4A, AAC, WAV, OGG | 20 MB |

The phone downloads each file from your server the first time it is shown and keeps it, so it opens instantly after that and pictures still show without internet. Deleting a file from the library breaks every component that uses it.

> Videos play best as MP4 (H.264). Keep them short: a 40 MB video costs the user 40 MB of data the first time.

## Video and music

- **Video**: shows a player with the phone's own controls. You can set a poster picture, the shape (width ÷ height), and whether it starts by itself, repeats or starts muted. It pauses when the user leaves the screen.
- **Music / audio**: a player with a title, a note, an optional cover picture, a play button and a seek bar. It plays even when the phone is on silent, and stops when the user leaves the screen.

## Web page (iframe)

Shows a web page inside the screen at the height you set. Links to the same site open inside it; links to other sites open in the browser. The address must start with **https://**, because Android blocks plain http pages inside apps. Some sites refuse to be shown inside another app or page; those stay blank in the panel preview.

## Ready-made blocks

Open **Ready-made** at the top of **Insert**. Each block is a complete section you can change afterwards.

- **Google sign-in**: the profile card and a sign-out button. Turn on Google sign-in under **App info** first, see [Google sign-in](/guides/google).
- **Login form**: email, password and a **Sign in** button whose workflow calls your API, saves the token and opens the next screen. Add your login endpoint under **API**, then open the button's workflow and pick it in the **Call API** block.
- **Sign-up form**: name, email and password sent to your API.
- **Sign-out button**: asks first, clears the saved token and goes back to the first screen.

Until every block has what it needs, the top bar shows **to finish**. You can save meanwhile, but publish and build wait until the list is empty.

> After updating to 0.11, build the app again once: the video, music and web page players are new parts of the phone app.
`,
  },
  {
    slug: "troubleshooting",
    group: "Server",
    title: "Troubleshooting",
    summary: "Common errors and what to do.",
    body: `
## Build errors

| Message | What to do |
|---|---|
| The build worker has no Android SDK | Install it in **Settings**, or use EAS Cloud. |
| Add the EAS project ID in the project Info tab | Follow [Build with EAS](/guides/eas), step 3. |
| Slug for project ... does not match | The project on expo.dev has a different slug. Create it again with the slug shown in **App info**. |
| Generating a new Keystore is not supported | Run \`npx eas-cli@latest credentials\` once, see [Build with EAS](/guides/eas). |
| Gradle daemon disappeared, exit code 137 | The server ran out of memory. Check swap with \`free -h\` and run one build at a time. |
| Add an Expo access token in Settings, or Expo rejected the access token | Create a new token on expo.dev and save it in **Settings**. |

The full log of every build is on the **Build** tab. The last screen of the log usually names the real cause, a few lines above *"BUILD FAILED"*.

## Panel problems

- **Blank page after an update**: press **Ctrl+F5**. If it stays blank, run \`docker compose up -d --build web\`.
- **Worker shows Offline**: start it with \`docker compose --profile build up -d worker\`, then check \`docker compose logs --tail 50 worker\`.
- **Android SDK shows Installed, then Not installed**: press **Try again** in Settings. The card lists any part that's still missing.
- **Download warns about an insecure connection**: the panel runs on plain http. Set up [Domain and HTTPS](/guides/https).

## Logs

\`\`\`
cd /root/mobile-apps/mobile-builder
docker compose logs --tail 100 server
docker compose logs --tail 100 worker
\`\`\`
`,
  },
];

export const guideBySlug = (slug: string) => GUIDES.find((g) => g.slug === slug);
