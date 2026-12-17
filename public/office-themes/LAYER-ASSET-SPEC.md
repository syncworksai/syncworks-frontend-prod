# SyncWorks photographic office layer production

Scope: founder-only Sterling Customer Lab. Preserve original office WebP files, customer dashboard routing, and existing settings. No new services.

## Master source sizes
- Classic Office: 1672 x 941 (verify against original pixel metadata at export)
- SyncWorks Future: 1400 x 764
- Modern Dark: 1799 x 1200
- Clean Light: 900 x 600

## First scene: Classic Office
1. Retain the untouched original image as the alignment reference and fallback.
2. Create an opaque clean plate: remove only the foreground desk, chair, desktop lamp and small desk objects; reconstruct concealed rug, floor and wall/cabinet surfaces. Keep the camera, framing, window, cabinet and all other geometry fixed. Preserve the plant.
3. Extract the original visible foreground desk, chair, lamp and desk objects from the source using a precise alpha mask; do not regenerate these as independently posed objects. Retain the original placement and contact shadows or export shadows separately.
4. If needed, export the plant as an independent foreground layer and reconstruct its concealed background.
5. Keep full-canvas alignment for every transparent layer. Do not crop to bounding boxes unless supplying explicit offsets in a future manifest.
6. Window masks and simulated light are already implemented as code; do not generate rain or every time-of-day variant as photos.
7. Deliver original-resolution PNG or lossless WebP with alpha for cutouts; opaque clean plate as PNG or WebP. Proposed names: classic-office-clean-plate.webp, classic-office-desk-chair.png, classic-office-lamp.png, classic-office-plant.png, classic-office-contact-shadow.png. Store new approved assets separately from existing originals. No asset is present or required at this stage.

## Integration acceptance
- Composite at rest matches original with no visible seams or doubled edges.
- Preserve aspect ratio and hotspot alignment in portrait and desktop; keep persistent dock when scene too compact.
- Only introduce subtle independent foreground translation after clean plate and cutouts pass visual review; never move a duplicated cutout over a baked-in original.
- Reduced-motion and keyboard navigation remain supported. No permission changes or real actions in Sterling.
- Verify all four original files, each theme selection, light toggle, day/night and masked rain; check resize, appearance drawer focus and task demo. Existing customer routes and Sterling workflows unchanged.
