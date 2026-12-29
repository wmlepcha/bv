<?php

namespace App\Services;

use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Shared\Date;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Worksheet\PageSetup;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** A formatted Excel download: frozen header row and first column, filters, banding and dates. */
class SpreadsheetExportService
{
    private const HEADER_FILL = '0B57B3';

    private const BAND_FILL = 'F3F6FB';

    /**
     * @param  iterable<array<int, mixed>>  $rows  the first row is the header
     * @param  array<string, array{string, string}>  $highlights  cell text => [fill, font] colours
     */
    public function download(string $filename, string $title, iterable $rows, array $highlights = []): StreamedResponse
    {
        $spreadsheet = new Spreadsheet;
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle($title);

        $line = 0;
        $columns = 1;

        foreach ($rows as $row) {
            $line++;
            $columns = max($columns, count($row));

            foreach (array_values($row) as $index => $value) {
                $cell = Coordinate::stringFromColumnIndex($index + 1).$line;

                if (is_string($value) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $value) === 1) {
                    $sheet->setCellValue($cell, Date::PHPToExcel($value));
                    $sheet->getStyle($cell)->getNumberFormat()->setFormatCode('d mmm yyyy');
                } elseif ($value !== null) {
                    // Always text, so a name starting with "=" is never run as a formula.
                    $sheet->setCellValueExplicit($cell, (string) $value, DataType::TYPE_STRING);
                }

                if ($line > 1 && isset($highlights[(string) $value])) {
                    [$fill, $font] = $highlights[(string) $value];
                    $sheet->getStyle($cell)->applyFromArray([
                        'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => $fill]],
                        'font' => ['bold' => true, 'color' => ['rgb' => $font]],
                    ]);
                } elseif ($line > 1 && $line % 2 === 1) {
                    $sheet->getStyle($cell)->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setRGB(self::BAND_FILL);
                }
            }
        }

        $last = Coordinate::stringFromColumnIndex($columns);
        $all = "A1:{$last}".max($line, 1);

        $sheet->getStyle($all)->applyFromArray([
            'borders' => ['allBorders' => ['borderStyle' => Border::BORDER_THIN, 'color' => ['rgb' => 'D9DEE7']]],
            'alignment' => ['vertical' => Alignment::VERTICAL_CENTER, 'horizontal' => Alignment::HORIZONTAL_LEFT],
        ]);
        $sheet->getStyle("A1:{$last}1")->applyFromArray([
            'font' => ['bold' => true, 'color' => ['rgb' => 'FFFFFF']],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => self::HEADER_FILL]],
        ]);
        $sheet->getRowDimension(1)->setRowHeight(24);
        $sheet->freezePane('B2');
        $sheet->setAutoFilter($all);

        for ($column = 1; $column <= $columns; $column++) {
            $sheet->getColumnDimension(Coordinate::stringFromColumnIndex($column))->setAutoSize(true);
        }

        $sheet->getPageSetup()
            ->setOrientation(PageSetup::ORIENTATION_LANDSCAPE)
            ->setFitToWidth(1)
            ->setFitToHeight(0)
            ->setRowsToRepeatAtTopByStartAndEnd(1, 1);

        return response()->streamDownload(function () use ($spreadsheet): void {
            (new Xlsx($spreadsheet))->save('php://output');
        }, $filename, ['Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
    }
}
