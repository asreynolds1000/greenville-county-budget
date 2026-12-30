/**
 * Password check for /new-spending/, a draft shared with a few readers for comment.
 * Vercel runs it before serving the page (`proxy` in vercel.json). The password is the
 * NEW_SPENDING_PASSWORD environment variable; without it the page stays closed.
 * It keeps the draft off the public site. It does not hide the text, which is in this public repository.
 */
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const PAGE = "/new-spending/";
const COOKIE = "new_spending_access";
const THIRTY_DAYS = 60 * 60 * 24 * 30;

/** @param {string} value */
const normalise = (value) => value.trim().toLowerCase();
/** @param {string} password */
const tokenFor = (password) => createHmac("sha256", normalise(password)).update(PAGE).digest("hex");
/** @param {string} a @param {string} b */
const same = (a, b) =>
  timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

/** @param {Request} request */
function cookieValue(request) {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === COOKIE) return rest.join("=");
  }
  return "";
}

/** @param {number} status */
function form(status, message = "") {
  const error = message ? `<p id="error" role="alert">${message}</p>` : "";
  const described = message ? ' aria-invalid="true" aria-describedby="error"' : "";
  return new Response(
    `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Draft for review</title>
<style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#faf9f6;color:#1f2421;font:18px/1.5 Georgia,serif}
main{box-sizing:border-box;width:100%;max-width:26rem;padding:1.5rem}
h1{margin:0 0 .5rem;font-size:1.75rem;line-height:1.2;text-wrap:balance}
p{margin:0 0 1.25rem;text-wrap:pretty}
label{display:block;margin-bottom:.35rem;font-weight:bold}
input,button{box-sizing:border-box;width:100%;min-height:48px;padding:.6rem .75rem;border:1px solid #5c645f;border-radius:6px;font:inherit}
button{margin-top:.75rem;border-color:#1f4d3a;background:#1f4d3a;color:#fff;cursor:pointer}
:focus-visible{outline:3px solid #1f4d3a;outline-offset:2px}
#error{margin:.5rem 0 0;color:#9b1c1c}
</style>
</head>
<body>
<main>
<h1>Draft for review</h1>
<p>Enter the password you were sent to read this page.</p>
<form method="post" action="${PAGE}">
<label for="password">Password</label>
<input id="password" name="password" type="password" autocomplete="current-password" autocapitalize="none" required autofocus${described}>
${error}
<button type="submit">Open the page</button>
</form>
</main>
</body>
</html>`,
    {
      status,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "private, no-store",
        "x-robots-tag": "noindex, nofollow",
      },
    },
  );
}

/** @param {Request} request @returns {Promise<Response>} */
export default async function storyGate(request) {
  const password = process.env.NEW_SPENDING_PASSWORD ?? "";
  if (!normalise(password)) {
    console.error("NEW_SPENDING_PASSWORD is not set, so /new-spending/ is closed.");
    return form(503, "This page is not open yet.");
  }
  const token = tokenFor(password);

  if (request.method === "POST") {
    let entered = "";
    try {
      entered = String((await request.formData()).get("password") ?? "");
    } catch {
      // A body that is not a form counts as a wrong password.
    }
    if (!same(normalise(entered), normalise(password))) return form(401, "That password did not match. Please try again.");
    return new Response(null, {
      status: 303,
      headers: {
        location: PAGE,
        "cache-control": "private, no-store",
        "set-cookie": `${COOKIE}=${token}; Path=/; Max-Age=${THIRTY_DAYS}; HttpOnly; Secure; SameSite=Lax`,
      },
    });
  }

  if (!same(cookieValue(request), token)) return form(401);
  // What next() from @vercel/functions returns: carry on to the static page.
  return new Response(null, { headers: { "x-middleware-next": "1", "x-robots-tag": "noindex, nofollow" } });
}
