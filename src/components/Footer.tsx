export function Footer() {
  return (
    <footer className="border-t border-[#E2E7F0] bg-[#102048] py-9 text-blue-100/80">
      <div className="mx-auto flex max-w-[1180px] flex-col gap-4 px-4 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="space-y-1">
          <p className="font-editorial text-lg font-semibold text-white">FileSure</p>
          <p className="max-w-xl leading-relaxed text-blue-100/75">
            Sample filings shown here belong to an illustrative made-up Indian company and do not
            represent an actual Ministry of Corporate Affairs entity.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-5 shrink-0 font-medium text-blue-50">
          <a href="#summary" className="hover:text-[#F59E0B] hover:underline underline-offset-2">
            Back to top
          </a>
          <a href="#compliance" className="hover:text-[#F59E0B] hover:underline underline-offset-2">
            Compliance matrix
          </a>
          <a href="#issues" className="hover:text-[#F59E0B] hover:underline underline-offset-2">
            Audit log
          </a>
          <a href="#load-data" className="hover:text-[#F59E0B] hover:underline underline-offset-2">
            Test inputs
          </a>
        </div>
      </div>
    </footer>
  );
}
