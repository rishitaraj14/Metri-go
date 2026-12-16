/**
 * Shared Mongoose schema serialization options mapping `_id` to `id`.
 */
export function buildJsonTransform(extraOmit = []) {
  return {
    virtuals: false,
    versionKey: false,
    transform(_doc, ret) {
      ret.id = ret._id;
      delete ret._id;
      delete ret.__v;
      for (const field of extraOmit) {
        delete ret[field];
      }
      return ret;
    },
  };
}
