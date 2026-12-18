/**
 * Extract a human-readable summary message and per-field error map from an Axios/DRF error.
 */
export function parseApiError(error, fallbackMessage = 'Something went wrong. Please try again.') {
  const response = error?.response;
  if (!response) {
    return {
      message: error?.message || 'Unable to connect to the server. Is the backend running?',
      fieldErrors: {},
    };
  }

  const data = response.data;
  if (!data) {
    return { message: fallbackMessage, fieldErrors: {} };
  }

  if (typeof data === 'string') {
    return { message: data, fieldErrors: {} };
  }

  const fieldErrors = {};
  const messages = [];

  if (data.detail) {
    messages.push(Array.isArray(data.detail) ? data.detail.join(' ') : String(data.detail));
  }

  if (data.non_field_errors) {
    const nfe = Array.isArray(data.non_field_errors)
      ? data.non_field_errors.join(' ')
      : String(data.non_field_errors);
    messages.push(nfe);
  }

  for (const [key, val] of Object.entries(data)) {
    if (key === 'detail' || key === 'non_field_errors') continue;
    const text = Array.isArray(val)
      ? val.map((item) => (typeof item === 'object' ? JSON.stringify(item) : String(item))).join(' ')
      : typeof val === 'object' && val !== null
        ? JSON.stringify(val)
        : String(val);
    fieldErrors[key] = text;
    if (messages.length === 0) {
      messages.push(`${key.replace(/_/g, ' ')}: ${text}`);
    }
  }

  return {
    message: messages[0] || fallbackMessage,
    fieldErrors,
  };
}
