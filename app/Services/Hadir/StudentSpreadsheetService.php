<?php

namespace App\Services\Hadir;

use Illuminate\Validation\ValidationException;
use SimpleXMLElement;
use ZipArchive;

class StudentSpreadsheetService
{
    public const int MAX_ROWS = 2000;

    /**
     * Parse a CSV or XLSX file into a list of raw string rows (including header row).
     *
     * @return list<list<string>>
     */
    public function parse(string $absolutePath, string $extension): array
    {
        if (! is_file($absolutePath) || filesize($absolutePath) === 0) {
            throw ValidationException::withMessages([
                'file' => 'File import kosong atau tidak dapat dibaca.',
            ]);
        }

        return match (strtolower($extension)) {
            'csv' => $this->parseCsv($absolutePath),
            'xlsx' => $this->parseXlsx($absolutePath),
            default => throw ValidationException::withMessages([
                'file' => 'Format file harus CSV atau XLSX.',
            ]),
        };
    }

    public function buildCsvTemplate(): string
    {
        $handle = fopen('php://temp', 'r+b');
        if ($handle === false) {
            return '';
        }

        fwrite($handle, "\xEF\xBB\xBF");
        fputcsv($handle, ['NIS', 'Nama', 'Kelas', 'Username', 'Jenis Kelamin']);
        fputcsv($handle, ['2407001', 'Contoh Siswa Satu', 'Kelas 7A', '', 'L']);
        rewind($handle);
        $content = stream_get_contents($handle);
        fclose($handle);

        return $content === false ? '' : $content;
    }

    public function buildXlsxTemplate(): string
    {
        $tempPath = tempnam(sys_get_temp_dir(), 'hadir_tpl_');
        if ($tempPath === false) {
            throw new \RuntimeException('Gagal membuat file template sementara.');
        }

        $zip = new ZipArchive;
        if ($zip->open($tempPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            @unlink($tempPath);
            throw new \RuntimeException('Gagal membuat arsip XLSX.');
        }

        $rows = [
            ['NIS', 'Nama', 'Kelas', 'Username', 'Jenis Kelamin'],
            ['2407001', 'Contoh Siswa Satu', 'Kelas 7A', '', 'L'],
        ];

        $zip->addFromString('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            .'<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            .'<Default Extension="xml" ContentType="application/xml"/>'
            .'<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
            .'<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
            .'</Types>');

        $zip->addFromString('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            .'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
            .'</Relationships>');

        $zip->addFromString('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            .'<sheets><sheet name="Siswa" sheetId="1" r:id="rId1"/></sheets>'
            .'</workbook>');

        $zip->addFromString('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            .'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
            .'</Relationships>');

        $sheetRowsXml = '';
        foreach ($rows as $rowIndex => $cells) {
            $excelRow = $rowIndex + 1;
            $cellsXml = '';
            foreach ($cells as $colIndex => $value) {
                $colLetter = $this->columnIndexToLetter($colIndex);
                $escaped = htmlspecialchars($value, ENT_XML1 | ENT_COMPAT, 'UTF-8');
                $cellsXml .= "<c r=\"{$colLetter}{$excelRow}\" t=\"inlineStr\"><is><t>{$escaped}</t></is></c>";
            }
            $sheetRowsXml .= "<row r=\"{$excelRow}\">{$cellsXml}</row>";
        }

        $zip->addFromString('xl/worksheets/sheet1.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            ."<sheetData>{$sheetRowsXml}</sheetData>"
            .'</worksheet>');

        $zip->close();
        $binary = file_get_contents($tempPath);
        @unlink($tempPath);

        if ($binary === false) {
            throw new \RuntimeException('Gagal membaca template XLSX.');
        }

        return $binary;
    }

    /**
     * @return list<list<string>>
     */
    private function parseCsv(string $path): array
    {
        $sample = file_get_contents($path, false, null, 0, 4096);
        if ($sample === false || $sample === '' || str_starts_with($sample, "PK\x03\x04") || str_contains($sample, "\0")) {
            throw ValidationException::withMessages([
                'file' => 'File CSV tidak valid atau rusak.',
            ]);
        }

        $handle = fopen($path, 'rb');
        if ($handle === false) {
            throw ValidationException::withMessages([
                'file' => 'File CSV tidak dapat dibuka.',
            ]);
        }

        $firstLine = fgets($handle);
        if ($firstLine === false) {
            fclose($handle);
            throw ValidationException::withMessages([
                'file' => 'File CSV kosong.',
            ]);
        }

        $firstLine = preg_replace('/^\xEF\xBB\xBF/', '', $firstLine) ?? $firstLine;
        $delimiter = $this->detectCsvDelimiter($firstLine);
        rewind($handle);

        $rows = [];
        $lineIndex = 0;

        while (($rawRow = fgetcsv($handle, 0, $delimiter)) !== false) {
            if ($lineIndex === 0 && isset($rawRow[0])) {
                $rawRow[0] = preg_replace('/^\xEF\xBB\xBF/', '', (string) $rawRow[0]) ?? (string) $rawRow[0];
            }

            $normalized = array_map(fn (?string $cell): string => trim((string) $cell), $rawRow);
            $lineIndex++;

            if ($this->isEmptyRow($normalized)) {
                continue;
            }

            $rows[] = $normalized;

            if (count($rows) > self::MAX_ROWS + 1) {
                fclose($handle);
                throw ValidationException::withMessages([
                    'file' => 'Jumlah baris melebihi batas maksimal '.self::MAX_ROWS.' siswa per batch.',
                ]);
            }
        }

        fclose($handle);

        if (count($rows) < 2) {
            throw ValidationException::withMessages([
                'file' => 'File CSV harus memiliki header dan minimal 1 baris data siswa.',
            ]);
        }

        return $rows;
    }

    /**
     * @return list<list<string>>
     */
    private function parseXlsx(string $path): array
    {
        $zip = new ZipArchive;
        if ($zip->open($path) !== true) {
            throw ValidationException::withMessages([
                'file' => 'File XLSX rusak atau bukan arsip Excel yang valid.',
            ]);
        }

        $workbookXml = $zip->getFromName('xl/workbook.xml');
        if ($workbookXml === false) {
            $zip->close();
            throw ValidationException::withMessages([
                'file' => 'Struktur workbook XLSX tidak valid.',
            ]);
        }

        $sharedStrings = $this->readSharedStrings($zip);
        $sheetPath = $this->resolveFirstWorksheetPath($zip, $workbookXml);
        $sheetXml = $zip->getFromName($sheetPath);
        $zip->close();

        if ($sheetXml === false) {
            throw ValidationException::withMessages([
                'file' => 'Worksheet pertama pada file XLSX tidak ditemukan.',
            ]);
        }

        $xml = simplexml_load_string($sheetXml, SimpleXMLElement::class, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
        if ($xml === false || ! isset($xml->sheetData)) {
            throw ValidationException::withMessages([
                'file' => 'Isi worksheet XLSX tidak dapat dibaca.',
            ]);
        }

        $rows = [];
        foreach ($xml->sheetData->row as $rowNode) {
            $cells = [];
            $maxCol = -1;

            foreach ($rowNode->c as $cellNode) {
                $ref = (string) ($cellNode['r'] ?? '');
                $colIndex = $ref !== '' ? $this->cellRefToColumnIndex($ref) : ($maxCol + 1);
                $maxCol = max($maxCol, $colIndex);
                $cells[$colIndex] = $this->extractCellValue($cellNode, $sharedStrings);
            }

            if ($maxCol < 0) {
                continue;
            }

            $denseRow = [];
            for ($i = 0; $i <= $maxCol; $i++) {
                $denseRow[] = trim($cells[$i] ?? '');
            }

            if ($this->isEmptyRow($denseRow)) {
                continue;
            }

            $rows[] = $denseRow;

            if (count($rows) > self::MAX_ROWS + 1) {
                throw ValidationException::withMessages([
                    'file' => 'Jumlah baris melebihi batas maksimal '.self::MAX_ROWS.' siswa per batch.',
                ]);
            }
        }

        if (count($rows) < 2) {
            throw ValidationException::withMessages([
                'file' => 'File XLSX harus memiliki header dan minimal 1 baris data siswa.',
            ]);
        }

        return $rows;
    }

    /**
     * @return list<string>
     */
    private function readSharedStrings(ZipArchive $zip): array
    {
        $content = $zip->getFromName('xl/sharedStrings.xml');
        if ($content === false) {
            return [];
        }

        $xml = simplexml_load_string($content, SimpleXMLElement::class, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
        if ($xml === false) {
            return [];
        }

        $strings = [];
        foreach ($xml->si as $si) {
            if (isset($si->t)) {
                $strings[] = (string) $si->t;
            } else {
                $text = '';
                foreach ($si->r as $run) {
                    $text .= (string) ($run->t ?? '');
                }
                $strings[] = $text;
            }
        }

        return $strings;
    }

    private function resolveFirstWorksheetPath(ZipArchive $zip, string $workbookXml): string
    {
        $workbook = simplexml_load_string($workbookXml, SimpleXMLElement::class, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
        $relsXml = $zip->getFromName('xl/_rels/workbook.xml.rels');

        if ($workbook !== false && $relsXml !== false) {
            $namespaces = $workbook->getNamespaces(true);
            $rNs = $namespaces['r'] ?? 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
            $firstSheet = $workbook->sheets->sheet[0] ?? null;

            if ($firstSheet !== null) {
                $rAttrs = $firstSheet->attributes($rNs);
                $relId = (string) ($rAttrs['id'] ?? '');
                $rels = simplexml_load_string($relsXml, SimpleXMLElement::class, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);

                if ($rels !== false && $relId !== '') {
                    foreach ($rels->Relationship as $rel) {
                        if ((string) $rel['Id'] === $relId) {
                            $target = ltrim((string) $rel['Target'], '/');

                            return str_starts_with($target, 'xl/') ? $target : 'xl/'.$target;
                        }
                    }
                }
            }
        }

        return 'xl/worksheets/sheet1.xml';
    }

    /**
     * @param  list<string>  $sharedStrings
     */
    private function extractCellValue(SimpleXMLElement $cellNode, array $sharedStrings): string
    {
        $type = (string) ($cellNode['t'] ?? '');

        if ($type === 's') {
            $index = (int) ($cellNode->v ?? -1);

            return $sharedStrings[$index] ?? '';
        }

        if ($type === 'inlineStr') {
            if (isset($cellNode->is->t)) {
                return (string) $cellNode->is->t;
            }

            $text = '';
            if (isset($cellNode->is->r)) {
                foreach ($cellNode->is->r as $run) {
                    $text .= (string) ($run->t ?? '');
                }
            }

            return $text;
        }

        return (string) ($cellNode->v ?? '');
    }

    private function cellRefToColumnIndex(string $cellRef): int
    {
        $letters = preg_replace('/[^A-Z]/i', '', $cellRef) ?? '';
        $letters = strtoupper($letters);
        $index = 0;

        for ($i = 0; $i < strlen($letters); $i++) {
            $index = ($index * 26) + (ord($letters[$i]) - ord('A') + 1);
        }

        return max(0, $index - 1);
    }

    private function columnIndexToLetter(int $index): string
    {
        $letter = '';
        $n = $index + 1;

        while ($n > 0) {
            $remainder = ($n - 1) % 26;
            $letter = chr(65 + $remainder).$letter;
            $n = intdiv($n - 1, 26);
        }

        return $letter;
    }

    private function detectCsvDelimiter(string $headerLine): string
    {
        $candidates = [',' => substr_count($headerLine, ','), ';' => substr_count($headerLine, ';'), "\t" => substr_count($headerLine, "\t")];
        arsort($candidates);
        $top = array_key_first($candidates);

        return ($top !== null && $candidates[$top] > 0) ? $top : ',';
    }

    /**
     * @param  list<string>  $row
     */
    private function isEmptyRow(array $row): bool
    {
        foreach ($row as $cell) {
            if ($cell !== '') {
                return false;
            }
        }

        return true;
    }
}
