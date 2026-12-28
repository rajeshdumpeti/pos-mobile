/**
 * A random UUID (version 4) for a round. It lets the phone send the same round again without it
 * being stored twice. It is no secret: the server only looks inside the signed-in account.
 */
export const roundId = (random: () => number = Math.random) =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (place) => {
    const value = Math.floor(random() * 16);
    return (place === 'x' ? value : (value & 3) | 8).toString(16);
  });
