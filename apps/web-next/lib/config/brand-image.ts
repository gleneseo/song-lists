/** The brand image to use for the app: the one configured, trimmed, or none when it is blank */
function resolveBrandImage(configured: string | undefined): string | undefined {
  return configured?.trim() || undefined;
}

/**
 * The graphic the app shows as its brand: large on the front page, and small
 * beside the title in the header, where it takes the place of the default
 * icon. Set `NEXT_PUBLIC_BRAND_IMAGE` to the path of an image under `public/`
 * (such as `/brand/gspotdjs.jpg`) to show one; without it the app shows none.
 * Like `NEXT_PUBLIC_APP_TITLE` it is fixed when the app is built.
 */
const BRAND_IMAGE = resolveBrandImage(process.env.NEXT_PUBLIC_BRAND_IMAGE);

export { BRAND_IMAGE, resolveBrandImage };
