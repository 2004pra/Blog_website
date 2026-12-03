// Cloudinary's upload signature, without the Node SDK (which cannot run on
// Workers). It is exactly what Flask's `api_sign_request` does: sort the
// parameters, join them, append the API secret, SHA-1 the result.

export async function signUploadParams(params, apiSecret) {
  const toSign =
    Object.keys(params)
      .sort()
      .map((key) => `${key}=${params[key]}`)
      .join('&') + apiSecret;

  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(toSign));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
