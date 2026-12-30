/** `?godmode=true` opens every chamber for a look round. What the player has really unlocked is neither used nor changed */
export const god = [...new URLSearchParams(location.search)].some(([k, v]) => k.toLowerCase().replace(/[^a-z]/g, '') === 'godmode' && /^(true|1)$/i.test(v));
