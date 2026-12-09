import { setLocale as setYupLocale } from "yup";
import { tr } from "./index";

// Functions resolve on validation, not when a module/schema is first imported.
setYupLocale({
  mixed: {
    default: () => tr("validation:generic.invalid"),
    required: () => tr("validation:generic.required"),
    oneOf: () => tr("validation:generic.invalid"),
    notOneOf: () => tr("validation:generic.invalid"),
  },
  string: {
    min: ({ min }) => tr("validation:generic.min", { min }),
    max: ({ max }) => tr("validation:generic.max", { max }),
    email: () => tr("validation:generic.email"),
    url: () => tr("validation:generic.url"),
    matches: () => tr("validation:generic.invalid"),
  },
  number: {
    min: ({ min }) => tr("validation:number.min", { min }),
    max: ({ max }) => tr("validation:number.max", { max }),
    integer: () => tr("validation:number.integer"),
  },
});
