// The part of libheif-js (libheif + libde265 compiled to WebAssembly) used by heic-worker.ts: libheif's C API.
// Pointers are offsets into the WebAssembly memory; functions returning `heif_error` write it to their first argument.
declare module "libheif-js/wasm-bundle.js" {
  type Ptr = number;
  const libheif: {
    HEAPU8: Uint8Array;
    HEAP32: Int32Array;
    HEAPU32: Uint32Array;
    _malloc(size: number): Ptr;
    _heif_context_alloc(): Ptr;
    _heif_context_read_from_memory_without_copy(err: Ptr, ctx: Ptr, data: Ptr, size: number, options: Ptr): void;
    _heif_context_get_primary_image_handle(err: Ptr, ctx: Ptr, outHandle: Ptr): void;
    _heif_image_handle_get_item_id(handle: Ptr): number;
    _heif_image_handle_get_width(handle: Ptr): number;
    _heif_image_handle_get_height(handle: Ptr): number;
    _heif_image_handle_get_image_tiling(err: Ptr, handle: Ptr, processTransformations: number, outTiling: Ptr): void;
    _heif_item_get_transformation_properties(ctx: Ptr, item: number, outList: Ptr, count: number): number;
    _heif_item_get_property_type(ctx: Ptr, item: number, property: number): number;
    _heif_item_get_property_transform_rotation_ccw(ctx: Ptr, item: number, property: number): number;
    _heif_item_get_property_transform_mirror(ctx: Ptr, item: number, property: number): number;
    _heif_decoding_options_alloc(): Ptr;
    _heif_decode_image(err: Ptr, handle: Ptr, outImage: Ptr, colorspace: number, chroma: number, options: Ptr): void;
    _heif_image_handle_decode_image_tile(err: Ptr, handle: Ptr, outImage: Ptr, colorspace: number, chroma: number, options: Ptr, tileX: number, tileY: number): void;
    _heif_image_get_width(image: Ptr, channel: number): number;
    _heif_image_get_height(image: Ptr, channel: number): number;
    _heif_image_get_plane_readonly(image: Ptr, channel: number, outStride: Ptr): Ptr;
    _heif_image_release(image: Ptr): void;
  };
  export default libheif;
}
