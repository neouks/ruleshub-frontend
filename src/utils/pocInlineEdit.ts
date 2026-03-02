import YAML from 'yaml';
import type { POC } from '@/types/api';

export interface PocEditableFields {
  templateId: string;
  name: string;
  author: string;
  severity: string;
  description: string;
  referenceText: string;
}

export const createEmptyPocEditableFields = (): PocEditableFields => ({
  templateId: '',
  name: '',
  author: '',
  severity: '',
  description: '',
  referenceText: '',
});

const parseYamlObject = (source: string): Record<string, any> | null => {
  try {
    const parsed = YAML.parse(source);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, any>;
  } catch {
    return null;
  }
};

const toReferenceText = (reference: unknown) => {
  if (!Array.isArray(reference)) return '';
  return reference
    .map((item) => String(item || '').trim())
    .filter((item) => item.length > 0)
    .join('\n');
};

export const createEditableFieldsFromPoc = (poc: POC): PocEditableFields => {
  const parsed = parseYamlObject(poc.raw_content || '');
  const info = (parsed?.info && typeof parsed.info === 'object' && !Array.isArray(parsed.info))
    ? (parsed.info as Record<string, any>)
    : {};
  const parsedSuccess = parsed !== null;

  return {
    templateId: String(parsed?.id ?? poc.template_id ?? poc.id ?? '').trim(),
    name: String(info.name ?? poc.info?.name ?? '').trim(),
    author: String(info.author ?? poc.info?.author ?? '').trim(),
    severity: String(info.severity ?? poc.info?.severity ?? '').trim(),
    description: parsedSuccess
      ? String(info.description ?? '').trim()
      : String(poc.info?.description ?? '').trim(),
    referenceText: parsedSuccess
      ? toReferenceText(info.reference)
      : toReferenceText(poc.info?.reference ?? []),
  };
};

export const extractEditableFieldsFromSource = (source: string): PocEditableFields | null => {
  const parsed = parseYamlObject(source);
  if (!parsed) return null;
  const info = (parsed.info && typeof parsed.info === 'object' && !Array.isArray(parsed.info))
    ? (parsed.info as Record<string, any>)
    : {};

  return {
    templateId: String(parsed.id ?? '').trim(),
    name: String(info.name ?? '').trim(),
    author: String(info.author ?? '').trim(),
    severity: String(info.severity ?? '').trim(),
    description: String(info.description ?? '').trim(),
    referenceText: toReferenceText(info.reference),
  };
};
