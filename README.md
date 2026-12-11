## stable-diffusion-webui-images-browser (reForge / Gradio 4 Fork)

Fork of [AlUlkesh/stable-diffusion-webui-images-browser](https://github.com/AlUlkesh/stable-diffusion-webui-images-browser) ported and optimized for [stable-diffusion-webui-reForge](https://github.com/Panchovix/stable-diffusion-webui-reForge) and Gradio 4.

### reForge & Gradio 4 Optimizations
- **Single-RPC image selection & page turns**: collapses the 5 sequential backend RPCs per thumbnail click/page turn into 1 RPC without decoding full `PIL.Image` bitmaps or re-serializing the entire `gr.Gallery` payload on every click.
- **Directory mtime-validated listing cache**: page navigation (`Next`/`Prev`/`First`/`End`/`Page Index`) reuses cached sorted listings in sub-millisecond time across 10k–100k+ image folders while automatically detecting newly generated or deleted files.
- **Header-only page-first & background EXIF indexing + persistent no-EXIF cache**: reads only image headers for the visible page first so large unindexed directories open immediately (even on mechanical HDDs) while remaining headers index sequentially in the background, preloads tooltip dimensions, generates thumbnails in parallel, and persists a SQLite sentinel for images/videos without EXIF so they are not re-scanned on every startup.
- **Gradio 4 frontend fixes**: `requestAnimationFrame`-debounced `MutationObserver` scoped to `#tab_image_browser`, cached tooltip JSON parsing, localized preview close button detection, and exact grid thumbnail indexing for keyboard/swipe navigation.

This is an image browser for browsing past generated pictures, viewing their generation information, sending parameters to `txt2img`, `img2img`, and other tabs, collecting images into Favorites, and deleting unwanted outputs.

## Installation

The extension can be installed directly from within the **Extensions -> Install from URL** tab in reForge using `https://github.com/Panchovix/stable-diffusion-webui-images-browser-reforge`.

You can also install it manually by running the following command from within the webui directory:

	git clone https://github.com/Panchovix/stable-diffusion-webui-images-browser-reforge extensions/stable-diffusion-webui-images-browser-reforge

and restart your stable-diffusion-webui, then you can see the new tab "Image Browser".

Please be aware that when scanning a directory for the first time, the png-cache will be built. This can take several minutes, depending on the amount of images.

## Recent updates
- Improved Search
- Formatted EXIF display
- Initial support for videos
- --image-browser-tmp-db command line parameter to offload database operations to a different location
- "All"-tab showing all the images from all tabs combined
- Size tooltip for thumbnails
- Optimized images in the thumbnail interface
- Send to ControlNet
- Hidable UI components
- Send to openOutpaint
- Regex search
- Maximum aesthetic_score filter
- Save ranking to EXIF option
- Maintenance tab
- Custom tabs
- Copy/Move to directory
- Keybindings
- Additional sorting and filtering by EXIF data including .txt file information
- Recyle bin option
- Add/Remove from saved directories, via buttons
- New dropdown with subdirs
- Option to not show the images from subdirs
- Refresh button
- Sort order
- View and save favorites with individual folder depth
- Now also supports jpg

Please also check the [discussions](https://github.com/AlUlkesh/stable-diffusion-webui-images-browser/discussions) for major update information.

## Keybindings
| Key | Explanation |
|---------|-------------|
| `0-5` | Ranks the current image, with 0 being the last option (None) |
| `F` | Adds the current image to Favorites |
| `R` | Refreshes the image gallery |
| `Delete` | Deletes the current image |
| `Ctrl + Arrow Left` | Goes to the previous page of images |
| `Ctrl + Arrow Right` | Goes to the next page of images |

(Ctrl can be changed in settings)

## Credit

Credit goes to the original maintainer of this extension: https://github.com/yfszzx and to major contributors https://github.com/Klace and https://github.com/EllangoK
