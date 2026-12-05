import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { referenceDataApi, type ReferenceItem } from "@/modules/referenceData/services/referenceDataApi";
import { ReferenceParentSelect } from "@/modules/referenceData/components/hierarchy/ReferenceParentSelect";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const item = (id: number, name = `Group ${id}`): ReferenceItem => ({
  id,
  name_en: name,
  name_ar: name,
  slug: `group-${id}`,
  status: "active",
  parent_id: null,
  code: null,
  sort_order: null,
  created_at: null,
});
function mount(value = "", options: ReferenceItem[] = [], excludeId?: number) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  function Form() {
    const [selected, setSelected] = useState(value);
    return (
      <label>
        Parent
        <ReferenceParentSelect
          type="job-titles"
          value={selected}
          options={options}
          excludeId={excludeId}
          onChange={setSelected}
        />
      </label>
    );
  }
  render(
    <QueryClientProvider client={client}>
      <Form />
    </QueryClientProvider>,
  );
}

it("does not fetch a catalog while closed, and paginates parents beyond the current table page", async () => {
  const list = vi
    .spyOn(referenceDataApi, "list")
    .mockImplementation(async (_type, filters) => ({
      items: [item(filters.page === 2 ? 81 : 1)],
      pagination: {
        current_page: filters.page ?? 1,
        per_page: 20,
        total: 1000,
        last_page: 50,
      },
    }));
  mount();
  expect(list).not.toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText("Parent"));
  await screen.findByRole("option", { name: "Group 1" });
  expect(list).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  fireEvent.click(await screen.findByRole("option", { name: "Group 81" }));
  expect(screen.getByLabelText("Parent")).toHaveTextContent("Group 81");
  expect(list).toHaveBeenCalledTimes(2);
  expect(list.mock.calls[1]?.[1]).toEqual({ search: "", page: 2 });
});

it("debounces server searches and retains the selected parent label", async () => {
  const list = vi
    .spyOn(referenceDataApi, "list")
    .mockImplementation(async (_type, filters) => ({
      items: [item(filters.search ? 9000 : 1)],
      pagination: { current_page: 1, per_page: 20, total: 1, last_page: 1 },
    }));
  mount("83", [item(83, "Existing parent")]);
  expect(screen.getByLabelText("Parent")).toHaveTextContent("Existing parent");
  fireEvent.click(screen.getByLabelText("Parent"));
  await screen.findByRole("option", { name: "Group 1" });
  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "developers" },
  });
  expect(list).toHaveBeenCalledTimes(1);
  fireEvent.click(await screen.findByRole("option", { name: "Group 9000" }));
  await waitFor(() =>
    expect(screen.getByLabelText("Parent")).toHaveTextContent("Group 9000"),
  );
  expect(list).toHaveBeenCalledTimes(2);
  expect(list.mock.calls[1]?.[1]).toEqual({ search: "developers", page: 1 });
});

it("blocks self-parent selection and permits clearing to top level", async () => {
  vi.spyOn(referenceDataApi, "list").mockResolvedValue({
    items: [item(17)],
    pagination: { current_page: 1, per_page: 20, total: 1, last_page: 1 },
  });
  mount("17", [item(17)], 17);
  fireEvent.click(screen.getByLabelText("Parent"));
  expect(
    await screen.findByRole("option", { name: "Group 17" }),
  ).toBeDisabled();
  fireEvent.click(screen.getByRole("option", { name: "Top level" }));
  expect(screen.getByLabelText("Parent")).toHaveTextContent("Top level");
});

it("shows a retryable error without downloading additional pages", async () => {
  const list = vi
    .spyOn(referenceDataApi, "list")
    .mockRejectedValueOnce(new Error("Network unavailable"))
    .mockResolvedValue({
      items: [item(1)],
      pagination: { current_page: 1, per_page: 20, total: 1, last_page: 1 },
    });
  mount();
  fireEvent.click(screen.getByLabelText("Parent"));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Options could not be loaded",
  );
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await screen.findByRole("option", { name: "Group 1" });
  expect(list).toHaveBeenCalledTimes(2);
});
