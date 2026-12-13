# Adding photos of finished dishes

1. Find the recipe folder: `cookbooks/<cookbook>/<slug>/`. Search titles with
   `grep -ril "title: .*<word>" cookbooks/*/*/sk.md`.
2. Create `photos/` inside it if missing and copy the photo there.
   - Name files `01-....jpg`, `02-....jpg`; the first one is the cover photo
     on cards and at the top of the recipe.
   - Then run `npm run photo -- cookbooks/<cookbook>/<slug>`. It converts HEIC to
     JPEG, turns the photo upright, caps it at 2400 px and removes the GPS
     location and all other metadata. Never commit a photo as it came from the
     phone: the repository may be public.
3. Nothing else to edit: the site finds every image in `photos/`.
4. Only real photos of the dish made from this recipe. No stock photos, no
   generated images, no page scans (those belong in `pages/`).
5. The build resizes and converts to WebP for the site. `npm run check` and the
   build stop on a photo that still carries a GPS location.
6. `npm run check`, then `npm run build` to confirm.
