import * as CryptoJS from 'crypto-js';

const EAPI_KEY = 'e82ckenh8dichen8';
const EAPI_MAGIC = 'nobody';
const EAPI_MAGIC_END = 'md5forencrypt';
const EAPI_SEPARATOR = '-36cd479b6b5-';

export function encryptEapi(url: string, data: any) {
  const text = JSON.stringify(data);
  const message = EAPI_MAGIC + url + 'use' + text + EAPI_MAGIC_END;
  const digest = CryptoJS.MD5(message).toString();
  const payload = url + EAPI_SEPARATOR + text + EAPI_SEPARATOR + digest;

  const key = CryptoJS.enc.Utf8.parse(EAPI_KEY);
  const encrypted = CryptoJS.AES.encrypt(payload, key, {
    mode: CryptoJS.mode.ECB,
    padding: CryptoJS.pad.Pkcs7,
  });

  return encrypted.toString().toUpperCase(); // EAPI usually expects uppercase hex or just base64? 
  // Wait, standard EAPI output is usually Hex. Let's try Hex.
  // Actually crypto-js toString() defaults to Base64.
  // Standard NCM EAPI is usually Hex string of the encrypted buffer.
}

// Helper to get Hex string from encrypted object
export function encryptEapiHex(url: string, data: any) {
  const text = JSON.stringify(data);
  const message = EAPI_MAGIC + url + 'use' + text + EAPI_MAGIC_END;
  const digest = CryptoJS.MD5(message).toString();
  const payload = url + EAPI_SEPARATOR + text + EAPI_SEPARATOR + digest;

  const key = CryptoJS.enc.Utf8.parse(EAPI_KEY);
  const encrypted = CryptoJS.AES.encrypt(payload, key, {
    mode: CryptoJS.mode.ECB,
    padding: CryptoJS.pad.Pkcs7,
  });

  return encrypted.ciphertext.toString(CryptoJS.enc.Hex).toUpperCase();
}
