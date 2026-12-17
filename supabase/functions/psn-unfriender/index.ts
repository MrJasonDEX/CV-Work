import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.8";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const origins = [
  "https://alljason.co.uk",
  "https://www.alljason.co.uk",
  "https://mrjasondex.github.io",
  "http://localhost:5500",
  "http://127.0.0.1:5500",
];

const cors = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && origins.includes(origin)
    ? origin
    : "https://alljason.co.uk",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});

const response = (body: unknown, status = 200, origin: string | null = null) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...cors(origin),
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });

const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const sonyAuth = "https://ca.account.sony.com/api/authz/v3/oauth";
const clientId = "09515159-7237-4370-9b40-3806e67c0891";
const basic =
  "Basic MDk1MTUxNTktNzIzNy00MzcwLTliNDAtMzgwNmU2N2MwODkxOnVjUGprYTV0bnRCMktxc1A=";

class PsnUpstreamError extends Error {
  stage: string;
  status: number;
  requestId: string;

  constructor(stage: string, status: number) {
    super(
      status === 403
        ? `Sony rejected the PlayStation request during ${stage.replaceAll("_", " ")} (HTTP 403). This is an upstream Sony rejection, not a Supabase sign-in error. A proxy is unlikely to fix an OAuth or session rejection.`
        : status === 401
        ? `Sony rejected the PlayStation session during ${stage.replaceAll("_", " ")} (HTTP 401). Try obtaining a fresh NPSSO from your own signed-in PlayStation browser.`
        : status === 429
        ? `Sony rate-limited the request during ${stage.replaceAll("_", " ")}. Stop retrying for now and try again later.`
        : `Sony returned HTTP ${status} during ${stage.replaceAll("_", " ")}. The request reached Sony, but Sony did not accept it.`,
    );
    this.name = "PsnUpstreamError";
    this.stage = stage;
    this.status = status;
    this.requestId = crypto.randomUUID();
  }
}

async function currentUser(req: Request) {
  const header = req.headers.get("Authorization") || "";
  const jwt = header.replace(/^Bearer\s+/i, "");
  if (!jwt) throw new Error("Sign in before using PSN Unfriender.");

  const client = createClient(SUPABASE_URL, ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: "Bearer " + jwt } },
  });
  const { data, error } = await client.auth.getUser(jwt);
  if (error || !data.user) {
    throw new Error("Your sign-in session is invalid or expired.");
  }
  return data.user;
}

async function request(
  method: string,
  url: string,
  options: RequestInit = {},
  stage = "psn_request",
  attempt = 0,
): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...options,
      method,
      signal: AbortSignal.timeout(30000),
    });
  } catch {
    if (attempt < 2) {
      await new Promise((resolve) => setTimeout(resolve, 700 * (attempt + 1)));
      return request(method, url, options, stage, attempt + 1);
    }
    throw new Error(`Could not reach Sony during ${stage.replaceAll("_", " ")}. Check again later.`);
  }

  if ([429, 500, 502, 503, 504].includes(res.status) && attempt < 2) {
    const retry = Number(res.headers.get("Retry-After")) || (2 ** attempt);
    await new Promise((resolve) => setTimeout(resolve, Math.min(retry, 8) * 1000));
    return request(method, url, options, stage, attempt + 1);
  }

  // Sony's OAuth authorize endpoint intentionally responds with a redirect.
  if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
    return res;
  }
  if (!res.ok) throw new PsnUpstreamError(stage, res.status);
  return res;
}

async function authCode(npsso: string) {
  const url = new URL(sonyAuth + "/authorize");
  url.search = new URLSearchParams({
    access_type: "offline",
    client_id: clientId,
    scope: "psn:mobile.v2.core psn:clientapp",
    redirect_uri: "com.scee.psxandroid.scecompcall://redirect",
    response_type: "code",
  }).toString();

  const res = await request(
    "GET",
    url.toString(),
    { headers: { Cookie: "npsso=" + npsso }, redirect: "manual" },
    "npsso_authorize",
  );
  const location = res.headers.get("location");
  if (!location) {
    throw new Error(
      "Sony completed the authorization request without the expected redirect. The OAuth flow may have changed.",
    );
  }

  let code: string | null = null;
  try {
    code = new URL(location).searchParams.get("code");
  } catch {
    code = new URLSearchParams(location.split("?")[1] || "").get("code");
  }
  if (!code) {
    throw new Error("Sony's authorization redirect did not contain an authorization code.");
  }
  return code;
}

async function accessToken(npsso: string) {
  const code = await authCode(npsso);
  const body = new URLSearchParams({
    code,
    grant_type: "authorization_code",
    redirect_uri: "com.scee.psxandroid.scecompcall://redirect",
    scope: "psn:mobile.v2.core psn:clientapp",
    token_format: "jwt",
  });
  const res = await request(
    "POST",
    sonyAuth + "/token",
    {
      headers: {
        Authorization: basic,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    },
    "oauth_token_exchange",
  );
  const data = await res.json();
  if (!data.access_token) {
    throw new Error("Sony's token response did not contain an access token.");
  }
  return data.access_token as string;
}

function psnHeaders(jwt: string) {
  return {
    "Content-Type": "application/json",
    "accept-language": "en-US",
    "user-agent": "okhttp/4.9.2",
    "Authorization": "Bearer " + jwt,
  };
}

function firstString(...values: unknown[]): string | null {
  for (const value of values) if (typeof value === "string" && value.trim()) return value.trim();
  return null;
}
function deepString(entry: any, keys: string[], depth = 0): string | null {
  if (!entry || typeof entry !== "object" || depth > 5) return null;
  for (const key of keys) {
    const value = entry[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  for (const value of Object.values(entry)) {
    if (value && typeof value === "object") {
      const found = deepString(value, keys, depth + 1);
      if (found) return found;
    }
  }
  return null;
}
function profilePayload(entry: any): any {
  return entry?.profile || entry?.publicProfile || entry?.userProfile || entry?.basicProfile || entry;
}
function accountIdOf(entry: any): string | null {
  return deepString(entry, ["accountId", "accountID", "account_id", "profileId", "profileID"]);
}
function onlineIdOf(entry: any): string | null {
  return deepString(entry, ["onlineId", "onlineID", "online_id", "onlineName", "online_name"]);
}
function avatarOf(entry: any): string | null {
  const url = deepString(entry, ["avatarUrl", "avatarURL", "avatar_url"]);
  if (url && /^https:\/\//i.test(url)) return url;
  for (const list of [entry?.avatars, entry?.avatarUrls, entry?.profile?.avatars, entry?.profile?.avatarUrls]) {
    if (Array.isArray(list)) {
      const found = list.map((item: any) => item?.url).find((value: any) => typeof value === "string" && /^https:\/\//i.test(value));
      if (found) return found;
    }
  }
  return null;
}
async function getFriends(jwt: string) {
  const res = await request('GET', 'https://m.np.playstation.com/api/userProfile/v1/internal/users/me/friends?limit=1000', { headers: psnHeaders(jwt) }, 'friends_list');
  const data = await res.json();
  const friendsKey = ["friends", "friendList", "friendsList", "items"].find((key) => Array.isArray(data?.[key])) || null;
  const entries = friendsKey ? data[friendsKey] : [];
  console.info("PSN friends response shape", JSON.stringify({
    topLevelKeys: Object.keys(data || {}),
    arrayKey: friendsKey,
    entryCount: entries.length,
    firstEntryType: entries.length ? typeof entries[0] : "none",
    firstEntryKeys: entries.length && typeof entries[0] === "object" && entries[0] ? Object.keys(entries[0]) : [],
  }));
  if (!friendsKey) {
    throw new Error("Sony's friends response format was not recognised. Your saved friend list was left unchanged; try again later.");
  }
  const friends = entries.map((entry: any) => typeof entry === "string" ? { accountId: entry, onlineId: null } : { accountId: accountIdOf(entry), onlineId: onlineIdOf(entry) }).filter((friend: any) => Boolean(friend.accountId));
  if (entries.length > 0 && friends.length === 0) {
    throw new Error("Sony returned friend records, but no account references could be read. Your saved friend list was left unchanged.");
  }
  return friends;
}
async function getProfiles(jwt: string, ids: string[]) {
  // The batch endpoint returns profile objects without accountId. That makes
  // it impossible to safely associate a returned username with a friend.
  // Use the account-specific endpoint so every profile is tied to the ID
  // used in its request; never infer identity from array ordering.
  const results: any[] = new Array(ids.length);
  let nextIndex = 0;
  let failedLookups = 0;
  const worker = async () => {
    while (true) {
      const index = nextIndex++;
      if (index >= ids.length) return;
      const accountId = ids[index];
      try {
        const url = "https://m.np.playstation.com/api/userProfile/v1/internal/users/" +
          encodeURIComponent(accountId) + "/profiles";
        const res = await request(
          "GET",
          url,
          { headers: psnHeaders(jwt) },
          "profile_lookup",
        );
        const data = await res.json();
        if (data && typeof data === "object" && !Array.isArray(data)) {
          const profile = data.profile || data.publicProfile || data.userProfile || data.basicProfile || data;
          results[index] = { accountId, profile };
        } else {
          failedLookups++;
        }
      } catch {
        failedLookups++;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(6, ids.length) }, () => worker()));
  const profiles = results.filter(Boolean);
  console.info("PSN account-specific profile lookup", JSON.stringify({
    requestedCount: ids.length,
    resolvedCount: profiles.length,
    failedCount: failedLookups,
    concurrency: Math.min(6, ids.length),
  }));
  return profiles;
}
async function record(
  userId: string,
  type: string,
  message: string,
  metadata: Record<string, unknown> = {},
) {
  const { error } = await admin.from("psn_activity").insert({
    user_id: userId,
    event_type: type,
    message,
    metadata,
  });
  if (error) console.warn("PSN activity write failed:", error.message);
}

async function sync(userId: string, npsso: string) {
  const jwt = await accessToken(npsso);
  const friends = await getFriends(jwt);
  const ids = friends.map((friend: any) => friend.accountId);
  const profiles = ids.length ? await getProfiles(jwt, ids) : [];
  const byId = new Map<string, any>();
  for (const entry of profiles) {
    const id = accountIdOf(entry);
    if (id) byId.set(id, profilePayload(entry));
  }
  const matchedProfileCount = friends.filter((friend: any) => byId.has(friend.accountId)).length;
  console.info("PSN profile matching summary", JSON.stringify({
    friendCount: friends.length,
    profileCount: profiles.length,
    matchedProfileCount,
    friendOnlineIdCount: friends.filter((friend: any) => Boolean(friend.onlineId)).length,
    profileOnlineIdCount: profiles.filter((entry: any) => Boolean(onlineIdOf(entry))).length,
    profileIdKeySamples: profiles.slice(0, 3).map((entry: any) => accountIdOf(entry) ? "account-id-present" : "account-id-missing"),
  }));
  if (friends.length > 0 && profiles.length === 0) {
    throw new Error("Sony returned your friends but no profile records. Your existing saved list was left unchanged; the response needs diagnosis.");
  }
  if (friends.length > 0 && matchedProfileCount === 0 && !friends.some((friend: any) => friend.onlineId)) {
    throw new Error("Sony returned profile data, but none of it could be matched to your friends. Your existing saved list was left unchanged.");
  }
  const now = new Date().toISOString();
  let usernamesFound = 0;

  const { data: existingRows, error: existingError } = await admin
    .from("psn_friends")
    .select("profile_id,online_id,display_name,avatar_url")
    .eq("user_id", userId);
  if (existingError) throw existingError;
  const existingById = new Map((existingRows || []).map((row: any) => [row.profile_id, row]));
  const rows = friends.map((friend: any) => {
    const id = friend.accountId;
    const profile = byId.get(id) || {};
    const candidateOnlineId = onlineIdOf(profile) || onlineIdOf(friend);
    const resolvedOnlineId = candidateOnlineId && !/^\d{12,}$/.test(candidateOnlineId) && candidateOnlineId !== id
      ? candidateOnlineId
      : null;
    const existing = existingById.get(id);
    const savedOnlineId = existing?.online_id && !/^\d{12,}$/.test(existing.online_id) && existing.online_id !== id
      ? existing.online_id
      : null;
    const savedDisplayName = existing?.display_name && !/^\d{12,}$/.test(existing.display_name) && existing.display_name !== id
      ? existing.display_name
      : null;
    const onlineId = resolvedOnlineId || savedOnlineId || "Username unavailable";
    if (resolvedOnlineId || savedOnlineId) usernamesFound++;
    const avatar = avatarOf(profile) || avatarOf(friend) || existing?.avatar_url || null;
    return {
      user_id: userId,
      profile_id: id,
      online_id: onlineId,
      display_name: resolvedOnlineId || savedDisplayName || onlineId,
      avatar_url: avatar,
      last_seen_at: now,
      updated_at: now,
    };
  });

  for (let i = 0; i < rows.length; i += 100) {
    const { error } = await admin.from("psn_friends").upsert(
      rows.slice(i, i + 100),
      { onConflict: "user_id,profile_id" },
    );
    if (error) throw error;
  }

  const { data: settings, error: settingsError } = await admin
    .from("psn_settings")
    .select("whitelist_patterns")
    .eq("user_id", userId)
    .maybeSingle();
  if (settingsError) throw settingsError;

  const patterns = (settings?.whitelist_patterns || [])
    .map((pattern: string) => {
      try {
        return new RegExp(pattern, "i");
      } catch {
        return null;
      }
    })
    .filter(Boolean) as RegExp[];

  for (const row of rows) {
    if (
      patterns.some((pattern) => pattern.test(row.online_id))
    ) {
      const { error } = await admin.from("psn_friends").update({
        is_kept: true,
        updated_at: now,
      }).eq("user_id", userId).eq("profile_id", row.profile_id);
      if (error) throw error;
    }
  }
  return { count: ids.length, usernames_found: usernamesFound, usernames_missing: ids.length - usernamesFound };
}

async function removeOne(jwt: string, id: string) {
  const url =
    "https://m.np.playstation.com/api/userProfile/v1/internal/users/me/friends/" +
    encodeURIComponent(id);
  await request("DELETE", url, { headers: psnHeaders(jwt) }, "friend_removal");
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: cors(origin) });
  }
  if (req.method !== "POST") {
    return response({ error: "Method not allowed." }, 405, origin);
  }

  try {
    const user = await currentUser(req);
    const body = await req.json();
    const action = String(body.action || "");

    if (action === "connect" || action === "load") {
      const npsso = String(body.npsso || "").trim();
      if (npsso.length < 20 || npsso.length > 500) {
        throw new Error("That NPSSO token does not look valid.");
      }
      const result = await sync(user.id, npsso);
      if (action === "connect") {
        await record(user.id, "connected", "Connected a PlayStation Network account", {
          friend_count: result.count,
          usernames_found: result.usernames_found,
          usernames_missing: result.usernames_missing,
        });
      } else {
        await record(user.id, "synced", "Synced " + result.count + " PlayStation friends", {
          count: result.count,
        });
      }
      return response(
        action === "connect"
          ? { connected: true, friend_count: result.count, usernames_found: result.usernames_found, usernames_missing: result.usernames_missing }
          : result,
        200,
        origin,
      );
    }

    if (action === "my_profile") {
      const npsso = String(body.npsso || "").trim();
      if (npsso.length < 20 || npsso.length > 500) {
        throw new Error("Reconnect your PlayStation account before loading profile details.");
      }
      const jwt = await accessToken(npsso);
      const url = "https://m.np.playstation.com/api/userProfile/v1/internal/users/me/profiles";
      const res = await request("GET", url, { headers: psnHeaders(jwt) }, "my_profile");
      const data = await res.json();
      const profile = data?.profile || data?.profiles?.[0] || data?.userProfile || data?.publicProfile || data;
      if (!profile || typeof profile !== "object") {
        throw new Error("Sony returned an unrecognised profile response.");
      }
      const safe = {
        onlineId: firstString(profile.onlineId, profile.onlineID),
        accountId: firstString(profile.accountId, profile.accountID),
        aboutMe: typeof profile.aboutMe === "string" ? profile.aboutMe : "",
        avatarUrls: Array.isArray(profile.avatarUrls) ? profile.avatarUrls : Array.isArray(profile.avatars) ? profile.avatars : [],
        plus: profile.plus ?? profile.isPlus ?? false,
        isOfficiallyVerified: profile.isOfficiallyVerified === true,
        trophySummary: profile.trophySummary || {},
      };
      return response({ profile: safe }, 200, origin);
    }

    if (action === "my_games") {
      const npsso = String(body.npsso || "").trim();
      if (npsso.length < 20 || npsso.length > 500) {
        throw new Error("Reconnect your PlayStation account before loading game activity.");
      }
      const jwt = await accessToken(npsso);
      const url = "https://m.np.playstation.com/api/gamelist/v2/users/me/titles?categories=ps4_game,ps5_native_game,pspc_game&limit=250&offset=0";
      const res = await request("GET", url, { headers: psnHeaders(jwt) }, "my_games");
      const data = await res.json();
      const entries = Array.isArray(data?.titles) ? data.titles
        : Array.isArray(data?.gameLibraryTitlesRetrieve?.games) ? data.gameLibraryTitlesRetrieve.games
        : Array.isArray(data?.games) ? data.games : [];
      const games = entries.map((game: any) => ({
        titleId: firstString(game.titleId, game.npTitleId),
        name: firstString(game.localizedName, game.name, game.titleName) || "Unknown game",
        imageUrl: firstString(game.localizedImageUrl, game.imageUrl, game.npTitleIconUrl),
        category: firstString(game.category, game.platform),
        playCount: Number(game.playCount || 0),
        playDuration: firstString(game.playDuration, game.playTime) || "PT0S",
        firstPlayedDateTime: firstString(game.firstPlayedDateTime, game.firstPlayedDate),
        lastPlayedDateTime: firstString(game.lastPlayedDateTime, game.lastPlayedDate),
        service: firstString(game.service),
      }));
      return response({ games, total: Number(data?.totalItemCount ?? games.length) }, 200, origin);
    }

    if (action === "lookup_player") {
      const npsso = String(body.npsso || "").trim();
      const onlineId = String(body.online_id || "").trim();
      if (npsso.length < 20 || npsso.length > 500) throw new Error("Reconnect your PlayStation account before searching.");
      if (!/^[A-Za-z0-9_-]{3,32}$/.test(onlineId)) throw new Error("Enter a valid PlayStation Online ID.");
      const jwt = await accessToken(npsso);
      const searchRes = await request("POST", "https://m.np.playstation.com/api/search/v1/universalSearch", {
        headers: psnHeaders(jwt),
        body: JSON.stringify({ searchTerm: onlineId, domainRequests: [{ domain: "SocialAllAccounts" }] }),
      }, "player_search");
      const searchData = await searchRes.json();
      const results = (searchData?.domainResponses || []).flatMap((domain: any) => Array.isArray(domain?.results) ? domain.results : []);
      const exact = results.find((item: any) => String(item?.socialMetadata?.onlineId || item?.onlineId || "").toLowerCase() === onlineId.toLowerCase());
      const selected = exact || results[0];
      const accountId = firstString(selected?.socialMetadata?.accountId, selected?.accountId, selected?.account?.accountId);
      if (!accountId) throw new Error("No public PlayStation profile was found for that Online ID.");
      const profileRes = await request("GET", "https://m.np.playstation.com/api/userProfile/v1/internal/users/" + encodeURIComponent(accountId) + "/profiles", { headers: psnHeaders(jwt) }, "player_profile");
      const profileData = await profileRes.json();
      const p = profilePayload(profileData);
      const safe = {
        onlineId: firstString(p.onlineId, p.onlineID, selected?.socialMetadata?.onlineId, selected?.onlineId) || onlineId,
        accountId,
        aboutMe: typeof p.aboutMe === "string" ? p.aboutMe : "",
        avatarUrls: Array.isArray(p.avatarUrls) ? p.avatarUrls : Array.isArray(p.avatars) ? p.avatars : [],
        plus: p.plus ?? false,
        isOfficiallyVerified: p.isOfficiallyVerified === true,
        trophySummary: p.trophySummary || {},
        primaryOnlineStatus: firstString(p.primaryOnlineStatus),
        presences: Array.isArray(p.presences) ? p.presences : [],
      };
      return response({ profile: safe }, 200, origin);
    }

    if (action === "remove") {
      if (body.confirm !== true) {
        throw new Error("Explicit confirmation is required.");
      }
      const ids = Array.isArray(body.profile_ids)
        ? body.profile_ids.map(String)
        : [];
      if (!ids.length || ids.length > 10) {
        throw new Error("Remove between 1 and 10 friends per batch.");
      }

      const { data: rows, error } = await admin.from("psn_friends")
        .select("profile_id,is_kept,removed_at")
        .eq("user_id", user.id)
        .in("profile_id", ids);
      if (error) throw error;

      const allowed = new Set(
        (rows || [])
          .filter((row) => !row.is_kept && !row.removed_at)
          .map((row) => row.profile_id),
      );
      if (ids.some((id) => !allowed.has(id))) {
        throw new Error(
          "One or more selected friends are protected, already removed or not in your saved list.",
        );
      }

      const npsso = String(body.npsso || "").trim();
      if (npsso.length < 20 || npsso.length > 500) {
        throw new Error("Reconnect your PlayStation account before removing friends.");
      }

      const jwt = await accessToken(npsso);
      const removed: string[] = [];
      const failures: { profile_id: string; error: string }[] = [];

      for (let i = 0; i < ids.length; i++) {
        const id = ids[i];
        try {
          await removeOne(jwt, id);
          removed.push(id);
          const { error: updateError } = await admin.from("psn_friends")
            .update({
              removed_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            })
            .eq("user_id", user.id)
            .eq("profile_id", id);
          if (updateError) throw updateError;
        } catch (error) {
          failures.push({
            profile_id: id,
            error: error instanceof Error ? error.message : "Unknown error",
          });
        }
        if (i + 1 < ids.length) {
          await new Promise((resolve) => setTimeout(resolve, 350));
        }
      }

      if (removed.length) {
        await record(
          user.id,
          "friend_removed",
          "Removed " + removed.length + " PlayStation friend(s)",
          { removed: removed.length, failed: failures.length },
        );
      }
      return response({ removed, failures }, 200, origin);
    }

    if (action === "disconnect") {
      return response({ disconnected: true }, 200, origin);
    }

    return response({ error: "Unknown action." }, 400, origin);
  } catch (error) {
    if (error instanceof PsnUpstreamError) {
      // Safe diagnostics only: never log NPSSO, authorization codes, tokens or request URLs.
      console.warn("PSN upstream rejection", {
        request_id: error.requestId,
        stage: error.stage,
        status: error.status,
      });
      return response({
        error: error.message,
        diagnostic: {
          request_id: error.requestId,
          stage: error.stage,
          upstream_status: error.status,
        },
      }, 502, origin);
    }
    const message = error instanceof Error ? error.message : "Unexpected server error.";
    return response({ error: message }, 400, origin);
  }
});
