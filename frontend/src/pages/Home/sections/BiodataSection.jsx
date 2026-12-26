import { FileText } from "lucide-react";

import BiodataWizard from "../../../features/biodata/BiodataWizard";

import { SECTIONS } from "../../../constants/navigation";

const BiodataSection = () => {
  return (
    <section
      id={SECTIONS.BIODATA}
      aria-labelledby="biodata-heading"
      className="bg-cream py-14 sm:py-20 lg:py-24"
    >
      <div className="mx-auto w-full max-w-5xl px-4 sm:px-8 lg:px-10">
        <div className="mb-8 text-center sm:mb-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-primary-light px-4 py-2 text-xs font-semibold text-primary">
            <FileText size={15} />
            Create your profile
          </div>

          <h2
            id="biodata-heading"
            className="mt-4 text-3xl font-extrabold tracking-tight text-primary sm:text-4xl lg:text-5xl"
          >
            Fill Your Biodata
          </h2>

          <div className="mx-auto mt-4 h-1 w-14 rounded-full bg-accent" />

          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-text-muted sm:text-base">
            Create a meaningful marriage biodata in five simple steps. Share
            your background, values and preferences at your own pace.
          </p>
        </div>

        <BiodataWizard />
      </div>
    </section>
  );
};

export default BiodataSection;
