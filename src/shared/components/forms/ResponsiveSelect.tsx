import { EmptyState, ErrorState } from "@/shared/components/feedback/AsyncState";
import { Check, ChevronDown, ListFilter, Search, X } from "lucide-react";
import {
  Children,
  isValidElement,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type OptionHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

type SelectOption = {
  label: string;
  value: string;
  disabled?: boolean;
};

function flattenOptions(children: ReactNode, disabled = false): SelectOption[] {
  return Children.toArray(children).flatMap((child) => {
    if (
      !isValidElement<{
        children?: ReactNode;
        disabled?: boolean;
        value?: OptionHTMLAttributes<HTMLOptionElement>["value"];
      }>(child)
    )
      return [];
    if (child.type !== "option")
      return flattenOptions(
        child.props.children,
        disabled || Boolean(child.props.disabled),
      );
    return [
      {
        label: optionText(child.props.children),
        value: String(child.props.value ?? optionText(child.props.children)),
        disabled: disabled || child.props.disabled,
      },
    ];
  });
}

type ResponsiveSelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  children: ReactNode;
  mobileTitle?: string;
};

function optionText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(optionText).join("");
  if (isValidElement<{ children?: ReactNode }>(node))
    return optionText(node.props.children);
  return "";
}

export function ResponsiveSelect({
  children,
  className = "",
  mobileTitle,
  ...props
}: ResponsiveSelectProps) {
  const [open, setOpen] = useState(false);
  const selectRef = useRef<HTMLSelectElement>(null);
  const options = useMemo(() => flattenOptions(children), [children]);
  const value = String(props.value ?? props.defaultValue ?? "");
  const selected = options.find((option) => option.value === value);
  const title =
    mobileTitle ?? props["aria-label"] ?? props.name ?? tr("ui:responsiveSelect.chooseOption");

  const selectOption = (nextValue: string) => {
    const select = selectRef.current;
    if (select) {
      const setValue = Object.getOwnPropertyDescriptor(
        HTMLSelectElement.prototype,
        "value",
      )?.set;
      setValue?.call(select, nextValue);
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
    setOpen(false);
  };

  return (
    <span className="responsive-select">
      <select
        {...props}
        ref={selectRef}
        className={`responsive-select__native ${className}`}
      >
        {children}
      </select>
      <span className="responsive-select__indicator" aria-hidden="true">
        <ChevronDown size={16} />
      </span>
      <button
        aria-label={`${title}: ${selected?.label ?? tr("ui:referenceOptions.notSelected")}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`responsive-select__trigger ${className}`}
        disabled={props.disabled}
        aria-invalid={props["aria-invalid"]}
        aria-describedby={props["aria-describedby"]}
        onClick={() => setOpen(true)}
        type="button"
      >
        <span>{selected?.label ?? title}</span>
        <ChevronDown aria-hidden="true" size={17} />
      </button>
      {open ? (
        <SelectionModal
          onClose={() => setOpen(false)}
          onSelect={selectOption}
          options={options}
          title={String(title)}
          value={value}
        />
      ) : null}
    </span>
  );
}

export function SelectionModal({
  title,
  options,
  value,
  onSelect,
  onClose,
  remote,
}: {
  title: string;
  options: SelectOption[];
  value: string;
  onSelect: (value: string) => void;
  onClose: () => void;
  remote?: {
    search: string;
    onSearch: (value: string) => void;
    loading: boolean;
    error: boolean;
    onRetry: () => void;
    page: number;
    pages: number;
    total: number;
    onPage: (page: number) => void;
  };
}) {
  useT();
  const titleId = useId();
  const modalRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const [query, setQuery] = useState("");
  const searchable = Boolean(remote) || options.length > 8;
  const visible = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return !remote && normalized
      ? options.filter((option) =>
          option.label.toLowerCase().includes(normalized),
        )
      : options;
  }, [options, query, remote]);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    document.body.style.overflow = "hidden";
    const focusable = () =>
      Array.from(
        modalRef.current?.querySelectorAll<HTMLElement>(
          'input:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      );
    (
      modalRef.current?.querySelector<HTMLElement>('[aria-selected="true"]') ??
      focusable()[0]
    )?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusable();
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (
        event.shiftKey &&
        last &&
        (document.activeElement === first ||
          !modalRef.current?.contains(document.activeElement))
      ) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && first && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus();
    };
  }, []);

  return createPortal(
    <div
      aria-labelledby={titleId}
      aria-modal="true"
      className={`selection-modal ${remote ? "selection-modal--remote" : ""}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      ref={modalRef}
      role="dialog"
    >
      <section className="selection-modal__sheet">
        <header className="selection-modal__header">
          <span className="selection-modal__heading-icon" aria-hidden="true">
            <ListFilter size={20} />
          </span>
          <h2 id={titleId}>{title}</h2>
          <button
            aria-label={tr("ui:selectionModal.closeOptions")}
            className="selection-modal__close"
            onClick={onClose}
            type="button"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        {searchable ? (
          <label className="selection-modal__search">
            <span className="visually-hidden">{tr("ui:selectionModal.searchOptions")}</span>
            <Search size={17} aria-hidden="true" />
            <input
              autoFocus
              onChange={(event) =>
                remote
                  ? remote.onSearch(event.target.value)
                  : setQuery(event.target.value)
              }
              maxLength={remote ? 100 : undefined}
              placeholder={tr("ui:selectionModal.searchOptions")}
              type="search"
              value={remote?.search ?? query}
            />
          </label>
        ) : null}
        <div
          aria-label={title}
          className="selection-modal__options"
          role="listbox"
        >
          {remote?.loading ? (
            <p className="selection-modal__empty" role="status">{tr("ui:selectionModal.loadingOptions")}</p>
          ) : remote?.error ? (
            <ErrorState
              variant="inline"
              message={<>{tr("ui:selectionModal.optionsCouldNotBeLoaded")}</>}
              onRetry={remote.onRetry}
              retryLabel={<>{tr("ui:selectionModal.retry")}</>}
            />
          ) : (
            visible.map((option) => (
              <button
                aria-selected={option.value === value}
                className="selection-modal__option"
                disabled={option.disabled}
                key={option.value || `empty-${option.label}`}
                onClick={() => onSelect(option.value)}
                role="option"
                type="button"
              >
                <span>{option.label}</span>
                {option.value === value ? (
                  <span className="selection-modal__check" aria-hidden="true">
                    <Check size={14} />
                  </span>
                ) : null}
              </button>
            ))
          )}
          {!remote?.loading && !remote?.error && !visible.length ? (
            <EmptyState
              icon={Search}
              size="compact"
              message={tr("ui:selectionModal.noOptionsFound")}
            />
          ) : null}
        </div>
        {remote ? (
          <footer className="selection-modal__pagination">
            <span>{tr("ui:selectionModal.pageOfResults", { page: remote.page, pages: remote.pages, total: remote.total })}</span>
            <div className="button-row">
              <button
                className="button button--secondary button--small"
                type="button"
                disabled={remote.loading || remote.page <= 1}
                onClick={() => remote.onPage(remote.page - 1)}
              >{tr("ui:selectionModal.previous")}</button>
              <button
                className="button button--secondary button--small"
                type="button"
                disabled={remote.loading || remote.page >= remote.pages}
                onClick={() => remote.onPage(remote.page + 1)}
              >{tr("ui:selectionModal.next")}</button>
            </div>
          </footer>
        ) : null}
      </section>
    </div>,
    document.body,
  );
}
