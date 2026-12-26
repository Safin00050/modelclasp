import React from "react";

const PROVIDER_BY_ORG: Record<string, { file: string; label: string }> = {
  "deepseek-ai": { file: "deepseek", label: "DeepSeek" },
  "meta-llama": { file: "meta", label: "Meta" },
  facebook: { file: "meta", label: "Meta" },
  Qwen: { file: "qwen", label: "Qwen" },
  mistralai: { file: "mistral", label: "Mistral AI" },
  google: { file: "google", label: "Google" },
  microsoft: { file: "microsoft", label: "Microsoft" },
};

export function providerFor(modelId: string): { src: string; label: string } {
  const org = modelId.includes("/") ? modelId.split("/")[0] : "";
  const known = PROVIDER_BY_ORG[org];
  if (known) return { src: "/providers/" + known.file + ".svg", label: known.label };
  return { src: "/providers/huggingface.svg", label: "Hugging Face" };
}

export function ProviderIcon({ modelId, size = 18, className = "" }: { modelId: string; size?: number; className?: string }) {
  const provider = providerFor(modelId);
  return (
    <img
      src={provider.src}
      alt={provider.label + " logo"}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={"inline-block shrink-0 object-contain " + className}
    />
  );
}

export function HuggingFaceIcon({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <img
      src="/providers/huggingface.svg"
      alt="Hugging Face logo"
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={"inline-block shrink-0 object-contain " + className}
    />
  );
}
