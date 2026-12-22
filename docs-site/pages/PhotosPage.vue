<script setup lang="ts">
import Example from '../components/Example.vue'
import PhotoViewerExample from '../examples/PhotoViewerExample.vue'
import PhotoViewerSource from '../examples/PhotoViewerExample.vue?raw'
import PhotoGalleryExample from '../examples/PhotoGalleryExample.vue'
import PhotoGallerySource from '../examples/PhotoGalleryExample.vue?raw'
import FileDropzoneExample from '../examples/FileDropzoneExample.vue'
import FileDropzoneSource from '../examples/FileDropzoneExample.vue?raw'
import EntityAvatarExample from '../examples/EntityAvatarExample.vue'
import EntityAvatarSource from '../examples/EntityAvatarExample.vue?raw'
</script>

<template>
  <h1>PhotoViewer, PhotoGallery, PhotoThumb, PhotoBackdrop, FileDropzone, EntityAvatar</h1>
  <p class="lead">
    The photo stack: the full-screen viewer that pages through a record's photos (or documents), the
    card that shows them with a cover, the tile and the blurred backdrop they are built from, the
    target files come into a form by, and the small picture or initials beside a name. With them the
    helpers the applications load images and files with: <code>createAuthedImages</code> and
    <code>useAuthedImage</code> for an API that wants its credentials, <code>PHOTO_ACCEPT</code>,
    <code>matchesAccept</code>, <code>isOutsideFileDrag</code> and <code>trackInPageDrags</code> for a
    drop target of the application's own, <code>formatBytes</code> for a size. The root exports the same
    helpers, so an application on the root keeps working.
  </p>
  <pre class="ex__code"><code>import {
  PhotoViewer, PhotoGallery, PhotoThumb, PhotoBackdrop, FileDropzone, EntityAvatar,
  createAuthedImages, useAuthedImage, useOwnedObjectUrl, PHOTO_ACCEPT, matchesAccept, isOutsideFileDrag, trackInPageDrags, formatBytes,
  type PhotoViewerItem, type PhotoViewerAction, type PhotoGalleryPhoto, type PhotoGalleryUpload, type AuthedImages,
} from '@inator3000/ui-kit/v2'</code></pre>

  <h2>Parts</h2>
  <table>
    <thead><tr><th>Component</th><th>Props</th><th>Slots · events</th><th>Does</th></tr></thead>
    <tbody>
      <tr>
        <td><code>PhotoViewer</code></td>
        <td><code>v-model:index</code>, <code>items</code>, <code>images</code>, <code>actions</code>, <code>busy</code>, <code>action-error</code>, <code>originals</code> zoom · open, <code>label</code> ("Photo viewer"), <code>failed-text</code>, <code>no-preview-text</code></td>
        <td><code>#info="{ item, index }"</code>; <code>action(key, item)</code></td>
        <td>One item at a time, full screen, on a native <code>&lt;dialog&gt;</code> on the top layer: the page behind it is inert, focus goes to the stage and comes back to the opener on close. The photo fits a frame that never changes size, over a blurred copy of itself; a glass bar 52px tall floats 12px in from the top with the counter, the zoom group (−, the percent, +, Fit), the application's actions as 32px quiet <code>Button</code>s (<code>label</code> the tooltip and the name; those that do not fit go into a ⋯ <code>ActionMenu</code>), the Details toggle and the ×; the info panel (title, meta lines, description, <code>#info</code>) 300px wide at the right, its open or closed choice remembered; 44px arrows at the sides; a filmstrip of 56px thumbs centred under the photo. Wheel, pinch, double-click or double-tap, the buttons and <code>+</code> <code>-</code> <code>0</code> zoom (to 6×); a drag and the arrow keys pan once zoomed; ←/→ page (a sideways swipe on a phone), wrapping at the ends. Paging keeps the photo on screen until the next has decoded and preloads both neighbours; <code>originalUrl</code> loads once zoomed in (<code>originals="zoom"</code>) or at once (<code>"open"</code>), held only while shown. An action with <code>confirm</code> opens a <code>ConfirmDialog</code> centred over the viewer (a phone too) and is emitted only once confirmed, for the item it named; <code>busy</code> holds the actions and the ×; <code>action-error</code> shows until the viewer moves on. Escape closes it unless busy, and so does a click or a tap on the blurred backdrop around the photo (not on the photo, the bar, the panel, the arrows or the filmstrip, nor the end of a drag, a pan or a pinch), where the mouse shows the plain cursor: the zoom-in, or the grab once zoomed, is over the photo alone; with a confirmation or the ⋯ menu open, Escape or that click closes that alone. On a phone (767px and under) the bar is a sticky 60px row with a drag handle (a swipe down closes), the photo pinned under it at 56dvh over the blurred photo, the info scrolling below.</td>
      </tr>
      <tr>
        <td><code>PhotoViewerItem</code>, <code>PhotoViewerAction</code></td>
        <td colspan="2">an item: <code>id</code>, <code>previewUrl</code>, <code>thumbnailUrl</code>, <code>originalUrl</code>, <code>title</code>, <code>meta</code>, <code>description</code>, <code>alt</code>, <code>placeholder</code>; an action: <code>key</code>, <code>label</code>, <code>icon</code>, <code>tone</code> danger, <code>disabled</code>, <code>hidden</code>, <code>confirm { title, text, confirmLabel, cancelLabel }</code></td>
        <td>An item without <code>previewUrl</code> (a PDF) shows a placeholder in the same frame with its title and <code>placeholder</code>'s word; one whose image fails says so. <code>icon</code> is any <code>&lt;svg&gt;</code> component (a <code>@vicons</code> one); <code>tone: 'danger'</code> colours the button and its confirmation red.</td>
      </tr>
      <tr>
        <td><code>PhotoGallery</code></td>
        <td><code>photos</code>, <code>cover</code>, <code>max</code>, <code>accept</code> (<code>PHOTO_ACCEPT</code>), <code>images</code>, <code>title</code> ("Photos"), <code>label</code>, <code>readonly</code>, <code>loading</code>, <code>error</code>, <code>uploads</code>, <code>busy</code>, <code>action-error</code>; the header's, the empty row's and the viewer's words: <code>add-label</code>, <code>camera-label</code>, <code>empty-text</code>, <code>add-word</code>, <code>cover-word</code>, <code>set-cover-label</code>, <code>download-label</code>, <code>delete-label</code>, <code>delete-title</code>, <code>delete-text</code>. The fixed English lines, as the root's, include the progress and refusal lines ("Uploading…", "Uploading n of m…", "could not be added", "this kind of file can't be added.", "Only n more photos fit.", "The photo could not be downloaded."), the accessible name "Open &lt;photo&gt;" on the cover and the tiles, and the fallback photo label "Photo n" (with <code>label</code>: "&lt;label&gt;, photo n"), which is the viewer's title and <code>alt</code> too.</td>
        <td><code>upload(files)</code>, <code>delete(photo)</code>, <code>set-cover(photo)</code></td>
        <td>The photos of one record as a <code>Card</code>: the header with the count as its hint and Add photos (and Take a photo on a phone) as <code>CardAction</code>s; the cover large (4:3), up to two more beside it sharing its height (three 4:3 tiles under it on a phone), every photo whole on the card's surface, never cropped, the last tile saying "+n"; one photo alone across the card, two side by side. With no photos a <code>CardEmpty</code> row adds the first. Files come from the picker, the camera or a drop from outside the page (the card's outline turns dashed brand); those <code>accept</code> refuses and those past <code>max</code> are named in an error notice. The viewer pages through them with Set as cover, Download (through <code>images</code>, or fetched with the page's cookies, saved under the photo's name) and Delete, which asks first. The application runs the requests and reports back through <code>uploads</code> ("Uploading 2 of 3…", a failed file named), <code>busy</code> and <code>action-error</code>.</td>
      </tr>
      <tr>
        <td><code>PhotoThumb</code></td>
        <td><code>url</code>, <code>images</code>, <code>label</code>, <code>more</code>, <code>whole</code></td>
        <td><code>open</code></td>
        <td>One small photo as a button named "Open <code>label</code>": the card's surface under a 1px border on a 10px radius, the brand border under the pointer. The image is out of the flow, so the tile's box is its parent's to size, and it is never cropped: the whole photo fitted inside. <code>whole</code> is deprecated and changes nothing. <code>more</code> writes "+n" over it.</td>
      </tr>
      <tr>
        <td><code>PhotoBackdrop</code></td>
        <td><code>src</code></td>
        <td>—</td>
        <td>Deprecated since 1.51.0, and draws nothing: the blurred copy it put behind a whole photo showed as a grey smudge round a cut-out (transparent PNG) photo. Still exported so a template that places it builds; drop it.</td>
      </tr>
      <tr>
        <td><code>FileDropzone</code></td>
        <td><code>v-model</code> (<code>File[]</code>), <code>accept</code>, <code>multiple</code>, <code>title</code>, <code>phone-title</code> ("Choose a file", "Choose files"), <code>active-title</code>, <code>more-title</code> ("Add more files"), <code>hint</code>, <code>remove-label</code> ("Remove"), <code>camera</code>, <code>camera-label</code> ("Take a photo")</td>
        <td><code>update:modelValue</code>, <code>refuse</code> (<code>{ file, reason }[]</code>, <code>type</code> or <code>count</code>)</td>
        <td>Files that are not taken are named under the target, with what is; <code>refused-message</code> gives other words, or <code>null</code> none. Where files come into a form: a 74px dashed target that is a button (a click opens the picker) and takes files dragged in from outside the page, lit while they are over it (a drag that started inside the page, an image nudged with the mouse, is no upload). <code>title</code> in bold over <code>hint</code> in the monospace. Only files of <code>accept</code>'s kinds are taken (a MIME type, <code>type/*</code>, an extension; everything without one); without <code>multiple</code> the first replaces what was there. The picked files are listed under it with their type and size and a remove named "Remove <code>name</code>". On a phone, where nothing is dropped, it says <code>phone-title</code> instead of <code>title</code>; with <code>camera</code> a second target beside it opens the camera, and the photo is taken as a picked file is. A desktop has no camera.</td>
      </tr>
      <tr>
        <td><code>EntityAvatar</code></td>
        <td><code>name</code>, <code>src</code>, <code>alt</code>, <code>size</code> (36), <code>shape</code> circle · rounded, <code>tone</code> neutral · brand, <code>color</code></td>
        <td>—</td>
        <td>A picture in a small round (or rounded, 24% of the size) frame, or the name's initials where there is none: the first letters of the first and the last word, two of one word, in the monospace at 36% of the size. The frame and the letters take the tone (the muted text, or the brand) or <code>color</code>'s own colour, the fill that colour at 11%. An image that fails to load gives way to the initials; a new <code>src</code> tries again. Named <code>alt</code> (or <code>name</code>) for a screen reader.</td>
      </tr>
      <tr>
        <td>the helpers</td>
        <td colspan="3"><code>createAuthedImages(transport, { baseUrl, maxCached })</code> → <code>AuthedImages</code> (<code>blob</code>, <code>objectUrl</code>, <code>clear</code>): an API's images fetched through its transport, small ones cached as object URLs; <code>useAuthedImage(images, url)</code> a displayable <code>src</code> ref; <code>useOwnedObjectUrl(images, url)</code> one large original released as the URL moves on. <code>createInatorApiContext(...).images</code> is one already made on the context's transport, released by its <code>clearTokens</code>, and the default <code>AccountAvatar</code> and <code>WorkspaceAvatar</code> load through without <code>provideAccountAvatars</code>; an image on another site (an absolute URL off the API's origin) is answered with its URL as it is, never sent the API's credentials. <code>PHOTO_ACCEPT</code> the four photo types an inator API takes; <code>matchesAccept(file, accept)</code>; <code>trackInPageDrags()</code> and <code>isOutsideFileDrag(event)</code> for a drop target of the application's own; <code>usePhotoZoom</code>, <code>decodePhoto</code> for a viewer of the application's own; <code>formatBytes(bytes, { empty, locale, fractionDigits })</code>.</td>
      </tr>
    </tbody>
  </table>

  <h2>Not ported</h2>
  <p>
    The root <code>PhotoViewer</code>'s <code>info-key</code> (no application passed one; the panel's choice is
    remembered under one key), naive's tooltips on the actions (the browser's own <code>title</code>) and its
    dialog provider (the question is the kit's <code>ConfirmDialog</code>). The root <code>EntityAvatar</code>'s
    <code>initials</code> prop and its <code>sm</code> · <code>md</code> · <code>lg</code> sizes (every application
    passes a number, or nothing). The root <code>PhotoGallery</code>'s one-line empty row of its own (it is the
    kit's <code>CardEmpty</code> now) and its <code>SectionHeader</code> (a <code>CardHeader</code>). The root's
    photo ids were <code>EntityId</code>; here they are the strings they always were.
  </p>

  <h2>Examples</h2>
  <Example title="PhotoViewer with PhotoThumb" description="A Thing's Photos card: six tiles, each shown whole; a tile opens the viewer with Set as cover, Download and Delete (which asks first). Try the keyboard: arrows page, + and − zoom, 0 fits, Escape closes; a click beside the photo closes it too. Narrow the window to a phone's width: the bar becomes a sticky row, the photo is pinned under it and the info scrolls below." :code="PhotoViewerSource" width="full">
    <PhotoViewerExample />
  </Example>
  <Example title="PhotoGallery" description="A recipe's photos: the cover and two more beside it; Add photos opens the picker, a drop from the desktop adds too (the third file of a batch fails here, to show the notice). The viewer's Delete asks first." :code="PhotoGallerySource" width="full">
    <PhotoGalleryExample />
  </Example>
  <Example title="FileDropzone" description="One file (a ZIP) and many (documents, listed under the target with a remove each). Drag a file from the desktop over a target to see it light." :code="FileDropzoneSource" width="full">
    <FileDropzoneExample />
  </Example>
  <Example title="EntityAvatar" description="A Thing's cover and a place's initials in rounded frames; a person with a colour of her own; one whose image failed; four sizes." :code="EntityAvatarSource" width="full">
    <EntityAvatarExample />
  </Example>
</template>
