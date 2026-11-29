// The subset of libheif-js (libheif + libde265 compiled to WebAssembly) used by heic-worker.ts.
declare module "libheif-js/wasm-bundle.js" {
  type Enum = { value: number };
  type HeifError = { code: Enum; subcode: Enum; message: string };
  type Context = { readonly __brand: "heif_context" };
  type Handle = { readonly __brand: "heif_image_handle" };
  type Image = { readonly __brand: "heif_image" };
  type Channel = { id: Enum; width: number; height: number; stride: number; bits_per_pixel: number; data: Uint8Array };
  type Decoded = { image: Image; width: number; height: number; channels: Channel[] };

  const libheif: {
    heif_colorspace: { heif_colorspace_RGB: Enum };
    heif_chroma: { heif_chroma_interleaved_RGB: Enum };
    heif_context_alloc(): Context;
    heif_context_read_from_memory(ctx: Context, data: Uint8Array): HeifError;
    heif_js_context_get_primary_image_handle(ctx: Context): Handle | HeifError;
    heif_image_handle_get_width(handle: Handle): number;
    heif_image_handle_get_height(handle: Handle): number;
    heif_js_decode_image2(handle: Handle, colorspace: Enum, chroma: Enum): Decoded | HeifError;
  };
  export default libheif;
}
