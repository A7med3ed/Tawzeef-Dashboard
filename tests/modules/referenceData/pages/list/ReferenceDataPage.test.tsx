import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { SessionContext } from "@/modules/auth/context/sessionContext";
import {
  referenceDataApi,
  type ReferenceItem,
  type ReferenceType,
} from "@/modules/referenceData/services/referenceDataApi";
import { ReferenceDataPage } from "@/modules/referenceData/pages/list/ReferenceDataPage";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const skill: ReferenceItem = {
  id: 1,
  name_en: "PHP",
  name_ar: "بي إتش بي",
  slug: "php",
  status: "active",
  code: null,
  parent_id: null,
  sort_order: null,
  created_at: null,
};

function mount(type: ReferenceType, items: ReferenceItem[] = []) {
  vi.spyOn(referenceDataApi, "list").mockResolvedValue({
    items,
    pagination: {
      current_page: 1,
      per_page: 20,
      total: items.length,
      last_page: 1,
    },
  });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <SessionContext.Provider
        value={{
          user: null,
          loading: false,
          error: null,
          can: () => true,
          login: vi.fn(),
          logout: vi.fn(),
          refresh: vi.fn(),
        }}
      >
        <MemoryRouter initialEntries={[`/admin/reference-data?type=${type}`]}>
          <ReferenceDataPage />
        </MemoryRouter>
      </SessionContext.Provider>
    </QueryClientProvider>,
  );
}

it("creates flat skills without a parent field and accepts full-length taxonomy labels", async () => {
  const create = vi
    .spyOn(referenceDataApi, "create")
    .mockResolvedValue({ item: skill });
  mount("skills");
  fireEvent.click(await screen.findByRole("button", { name: "Add item" }));
  expect(screen.queryByLabelText("Parent")).not.toBeInTheDocument();
  const english = screen.getByLabelText(/^English name/);
  const arabic = screen.getByLabelText(/^Arabic name/);
  expect(english).toHaveAttribute("maxLength", "255");
  expect(arabic).toHaveAttribute("maxLength", "255");
  fireEvent.change(english, { target: { value: "A".repeat(200) } });
  fireEvent.change(arabic, { target: { value: "ب".repeat(200) } });
  fireEvent.click(screen.getByRole("button", { name: "Create item" }));
  await waitFor(() =>
    expect(create).toHaveBeenCalledWith("skills", {
      name_en: "A".repeat(200),
      name_ar: "ب".repeat(200),
      status: "active",
    }),
  );
  expect(create.mock.calls[0]?.[1]).not.toHaveProperty("parent_id");
});

it("edits skills without sending an unsupported parent_id to the backend", async () => {
  const update = vi
    .spyOn(referenceDataApi, "update")
    .mockResolvedValue({ item: skill });
  mount("skills", [skill]);
  const title = await screen.findByText("PHP", { selector: "strong" });
  fireEvent.click(title.closest("summary")!);
  expect(screen.queryByLabelText("Parent")).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/^English name/), {
    target: { value: "PHP programming" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() =>
    expect(update).toHaveBeenCalledWith("skills", 1, {
      name_en: "PHP programming",
      name_ar: skill.name_ar,
      slug: "php",
      status: "active",
    }),
  );
  expect(update.mock.calls[0]?.[2]).not.toHaveProperty("parent_id");
});

it.each<ReferenceType>(["industries", "job-titles"])(
  "retains parent selection for %s",
  async (type) => {
    mount(type);
    fireEvent.click(await screen.findByRole("button", { name: "Add item" }));
    expect(screen.getByLabelText("Parent")).toBeInTheDocument();
    expect(screen.getByLabelText(/^English name/)).toHaveAttribute(
      "maxLength",
      "255",
    );
  },
);

it("keeps country label limits at 150 characters", async () => {
  mount("countries");
  fireEvent.click(await screen.findByRole("button", { name: "Add item" }));
  expect(screen.getByLabelText(/^English name/)).toHaveAttribute(
    "maxLength",
    "150",
  );
  expect(screen.getByLabelText(/^Arabic name/)).toHaveAttribute(
    "maxLength",
    "150",
  );
  expect(screen.queryByLabelText("Parent")).not.toBeInTheDocument();
});

it("resolves labels for parents outside the current list page in one bounded lookup", async () => {
  const parent = { ...skill, id: 901, name_en: "Existing parent" };
  const child = { ...skill, id: 902, parent_id: parent.id };
  const labels = vi
    .spyOn(referenceDataApi, "labels")
    .mockResolvedValue([parent]);
  mount("job-titles", [child]);
  await screen.findByText("PHP", { selector: "strong" });
  await waitFor(() =>
    expect(screen.getByLabelText("Parent")).toHaveTextContent(
      "Existing parent",
    ),
  );
  expect(labels).toHaveBeenCalledTimes(1);
  expect(labels.mock.calls[0]?.slice(0, 2)).toEqual(["job-titles", [901]]);
  expect(referenceDataApi.list).toHaveBeenCalledTimes(1);
});
