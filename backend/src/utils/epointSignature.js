const crypto = require("crypto");

const toBase64 = (value) => Buffer.from(value, "utf8").toString("base64");

const buildData = (payload) => {
  return toBase64(JSON.stringify(payload));
};

const signData = ({ data, privateKey }) => {
  if (!privateKey) {
    throw new Error("Epoint private key is not configured");
  }
  const digest = crypto
    .createHash("sha1")
    .update(`${privateKey}${data}${privateKey}`, "utf8")
    .digest();
  return Buffer.from(digest).toString("base64");
};

const buildSignedRequest = ({ payload, privateKey }) => {
  const data = buildData(payload);
  const signature = signData({ data, privateKey });
  return { data, signature };
};

/**
 * Verify a gateway callback signature in constant time so the comparison
 * can't leak how many leading bytes matched (timing side channel).
 */
const verifySignature = ({ data, signature, privateKey }) => {
  if (!data || !signature) return false;
  const expected = Buffer.from(signData({ data, privateKey }), "utf8");
  const received = Buffer.from(String(signature), "utf8");
  if (expected.length !== received.length) return false;
  return crypto.timingSafeEqual(expected, received);
};

const decodeData = (data) => {
  const decoded = Buffer.from(String(data || ""), "base64").toString("utf8");
  return JSON.parse(decoded);
};

module.exports = {
  buildSignedRequest,
  verifySignature,
  decodeData,
};
