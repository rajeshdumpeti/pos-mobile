/**
 * A random UUID (version 4) for something the phone creates. It lets the phone send the same thing
 * again without it being stored twice. It is no secret: the server only looks inside the signed-in
 * account.
 */
export const randomId = (random: () => number = Math.random) =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (place) => {
    const value = Math.floor(random() * 16);
    return (place === 'x' ? value : (value & 3) | 8).toString(16);
  });
