"use client";

import { Github, Info, ShieldCheck, Heart, Scale } from "lucide-react";
import { useExtracted } from "next-intl";
import { usePageTitle } from "@/hooks/use-page-title";
import { BASE_PATH } from "@/utils/editor/utils";
import { Logo } from "../svg";

/** Corresponding Source of this modified version (AGPL-3.0 sections 6 and 13) */
const SOURCE_URL = "https://github.com/313DEVGRP/OnlyOffice-AGPL-Obligations";

export function AboutView() {
  const t = useExtracted();
  usePageTitle(t("About — A-RMS Office"));

  return (
    <div className="max-w-4xl mx-auto space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="text-center space-y-4">
        <div className="inline-flex items-center justify-center w-20 h-20 bg-primary/10 rounded-3xl mb-4">
          <Logo className="w-12 h-12" />
        </div>
        <h1 className="text-4xl font-extrabold tracking-tight">
          {"A-RMS OFFICE"}
        </h1>
        <p className="text-xl text-text-secondary max-w-2xl mx-auto">
          {t(
            "A modern, high-performance web-based office suite designed for the future of productivity.",
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-12">
        <div className="p-8 bg-white/5 dark:bg-white/5 border border-border dark:border-white/10 rounded-3xl hover:border-primary/50 dark:hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5 transition-all group">
          <div className="w-12 h-12 bg-primary/10 dark:bg-primary/20 rounded-2xl flex items-center justify-center mb-6">
            <Github className="w-6 h-6 text-primary" />
          </div>
          <h3 className="text-xl font-bold mb-3">{t("Open Source")}</h3>
          <p className="text-text-secondary dark:text-slate-400 text-sm leading-relaxed mb-6">
            {t(
              "We believe in the power of community. The source code for this project is available on GitHub for everyone to view, contribute, and improve.",
            )}
          </p>
          <a
            href={SOURCE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center text-sm font-semibold text-primary hover:underline"
          >
            {t("View on GitHub")}
          </a>
        </div>

        <div className="p-8 bg-white/5 dark:bg-white/5 border border-border dark:border-white/10 rounded-3xl hover:border-primary/50 dark:hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5 transition-all group">
          <div className="w-12 h-12 bg-primary/10 dark:bg-primary/20 rounded-2xl flex items-center justify-center mb-6">
            <ShieldCheck className="w-6 h-6 text-primary" />
          </div>
          <h3 className="text-xl font-bold mb-3">
            {t("Powered by OnlyOffice")}
          </h3>
          <p className="text-text-secondary dark:text-slate-400 text-sm leading-relaxed">
            {t(
              "This project is built upon the robust foundation of OnlyOffice open-source code. We strictly adhere to and support OnlyOffice's open-source license, ensuring a sustainable ecosystem for document processing.",
            )}
          </p>
        </div>
      </div>

      <div className="p-10 bg-linear-to-br from-primary/10 to-orange-500/10 dark:from-primary/15 dark:to-orange-500/5 border border-primary/20 dark:border-primary/30 rounded-3xl text-center space-y-6 shadow-lg shadow-primary/5">
        <Heart className="w-8 h-8 text-red-500 dark:text-red-400 mx-auto fill-red-500 dark:fill-red-400 animate-pulse" />
        <div className="space-y-2">
          <h3 className="text-2xl font-bold">{t("Our Commitment")}</h3>
          <p className="text-text-secondary dark:text-slate-400 text-sm max-w-xl mx-auto leading-relaxed">
            {t(
              "Our goal is to provide a seamless, local-first office experience while maintaining the highest standards of compatibility and open-source compliance.",
            )}
          </p>
        </div>
      </div>

      {/* Appropriate Legal Notices (AGPL-3.0 section 5(d)) */}
      <div className="p-8 bg-white/5 dark:bg-white/5 border border-border dark:border-white/10 rounded-3xl space-y-4">
        <div className="flex items-center gap-3">
          <Scale className="w-5 h-5 text-primary" />
          <h3 className="text-xl font-bold">{t("License")}</h3>
        </div>
        <div className="text-text-secondary dark:text-slate-400 text-sm leading-relaxed space-y-3">
          <p>
            {"A-RMS Office — Copyright © 2026 313DEVGRP"}
            <br />
            {"office-website — Copyright © the office-website authors"}
            <br />
            {"ONLYOFFICE Docs — Copyright © Ascensio System SIA"}
          </p>
          <p>
            {t(
              "This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License version 3 as published by the Free Software Foundation.",
            )}
          </p>
          <p>
            {t(
              "This program is distributed WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License for more details.",
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
          <a
            href={`${BASE_PATH}/LICENSE.txt`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline"
          >
            {t("Read the license")}
          </a>
          <a
            href={SOURCE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline"
          >
            {t("Get the source code")}
          </a>
          <a
            href={`${SOURCE_URL}/blob/main/NOTICE.md`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline"
          >
            {t("Copyright and third-party notices")}
          </a>
        </div>
      </div>
    </div>
  );
}
