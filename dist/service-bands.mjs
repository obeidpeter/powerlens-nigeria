// Service bands under NERC's service-based tariff: the minimum average hours of
// supply a day that a distributor commits to on feeders in each band.
export const bandHours = Object.freeze({A:20, B:16, C:12, D:8, E:4});
export const bandNames = Object.freeze(Object.keys(bandHours));
