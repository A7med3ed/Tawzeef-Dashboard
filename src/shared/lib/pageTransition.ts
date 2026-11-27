import { hashKey, type QueryKey } from "@tanstack/react-query";

function withoutPage(key: QueryKey) {
  const filters = key.at(-1);
  return typeof filters === "object" && filters !== null
    ? hashKey([...key.slice(0, -1), { ...filters, page: undefined }])
    : hashKey(key);
}

export function sameListPage(key: QueryKey) {
  const scope = withoutPage(key);
  return <Data>(data: Data | undefined, previous?: { queryKey: QueryKey }) =>
    previous && withoutPage(previous.queryKey) === scope ? data : undefined;
}
