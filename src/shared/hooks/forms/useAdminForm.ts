import { useFormik,type FormikConfig,type FormikValues } from "formik";
export function useAdminForm<T extends FormikValues>(config: FormikConfig<T>) {
  return useFormik<T>({ validateOnBlur: true, validateOnChange: true, ...config });
}
