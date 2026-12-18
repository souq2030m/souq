<?php

/**
 * Merchant KYC (KSA) — store submit + Master review.
 * Real MySQL only · store_id isolated · zero fake rows.
 */

function souq_ensure_store_kyc_tables(PDO $pdo): void
{
    try {
        if ((string) $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) !== 'mysql') {
            return;
        }
        if (!function_exists('souq_table_exists')) {
            return;
        }
        if (!souq_table_exists($pdo, 'store_kyc_submissions')) {
            $pdo->exec(
                "CREATE TABLE IF NOT EXISTS `store_kyc_submissions` (
                    `id` VARCHAR(64) NOT NULL,
                    `store_id` VARCHAR(64) NOT NULL,
                    `business_type` VARCHAR(32) NOT NULL DEFAULT 'establishment',
                    `status` VARCHAR(32) NOT NULL DEFAULT 'draft',
                    `legal_name_ar` VARCHAR(255) NULL,
                    `legal_name_en` VARCHAR(255) NULL,
                    `trade_name` VARCHAR(255) NULL,
                    `cr_number` VARCHAR(64) NULL,
                    `cr_expiry` DATE NULL,
                    `vat_number` VARCHAR(32) NULL,
                    `national_id` VARCHAR(32) NULL,
                    `owner_name` VARCHAR(191) NULL,
                    `owner_phone` VARCHAR(64) NULL,
                    `owner_email` VARCHAR(191) NULL,
                    `national_address` VARCHAR(255) NULL,
                    `city` VARCHAR(128) NULL,
                    `iban` VARCHAR(64) NULL,
                    `bank_name` VARCHAR(128) NULL,
                    `account_holder_name` VARCHAR(191) NULL,
                    `store_domain` VARCHAR(255) NULL,
                    `activity_description` TEXT NULL,
                    `documents_json` LONGTEXT NULL,
                    `doc_hashes_json` TEXT NULL,
                    `terms_accepted_at` TIMESTAMP NULL DEFAULT NULL,
                    `policy_accepted_at` TIMESTAMP NULL DEFAULT NULL,
                    `attestation_original` TINYINT(1) NOT NULL DEFAULT 0,
                    `attestation_no_duplicate` TINYINT(1) NOT NULL DEFAULT 0,
                    `submitted_at` TIMESTAMP NULL DEFAULT NULL,
                    `reviewed_at` TIMESTAMP NULL DEFAULT NULL,
                    `reviewed_by` VARCHAR(191) NULL,
                    `review_reason` VARCHAR(1000) NULL,
                    `version` INT NOT NULL DEFAULT 1,
                    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    `updated_at` TIMESTAMP NULL DEFAULT NULL,
                    PRIMARY KEY (`id`),
                    UNIQUE KEY `store_kyc_store_unique` (`store_id`),
                    KEY `store_kyc_status_idx` (`status`, `submitted_at`),
                    KEY `store_kyc_cr_idx` (`cr_number`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
            );
        }
        // Saudi Business Center e-auth certificate (رقم شهادة التوثيق)
        foreach (
            [
                'eauth_certificate_number' => "ALTER TABLE `store_kyc_submissions` ADD COLUMN `eauth_certificate_number` VARCHAR(64) NULL AFTER `store_domain`",
                'entity_identifier' => "ALTER TABLE `store_kyc_submissions` ADD COLUMN `entity_identifier` VARCHAR(64) NULL AFTER `eauth_certificate_number`",
            ] as $col => $sql
        ) {
            try {
                $chk = $pdo->query("SHOW COLUMNS FROM `store_kyc_submissions` LIKE " . $pdo->quote($col));
                if ($chk && !$chk->fetch(PDO::FETCH_ASSOC)) {
                    $pdo->exec($sql);
                }
            } catch (Throwable $ignore) {
                // best-effort column add
            }
        }
    } catch (Throwable $e) {
        // Table create is best-effort; callers still fail clearly on query.
    }
}

/**
 * @param array<string,mixed> $row
 * @return array<string,mixed>
 */
function souq_kyc_normalize_row(array $row): array
{
    $docs = [];
    $rawDocs = (string) ($row['documents_json'] ?? '');
    if ($rawDocs !== '') {
        $decoded = json_decode($rawDocs, true);
        if (is_array($decoded)) {
            $docs = $decoded;
        }
    }
    $hashes = [];
    $rawHashes = (string) ($row['doc_hashes_json'] ?? '');
    if ($rawHashes !== '') {
        $decodedH = json_decode($rawHashes, true);
        if (is_array($decodedH)) {
            $hashes = $decodedH;
        }
    }

    return [
        'id' => (string) ($row['id'] ?? ''),
        'store_id' => (string) ($row['store_id'] ?? ''),
        'business_type' => (string) ($row['business_type'] ?? 'establishment'),
        'status' => (string) ($row['status'] ?? 'draft'),
        'legal_name_ar' => (string) ($row['legal_name_ar'] ?? ''),
        'legal_name_en' => (string) ($row['legal_name_en'] ?? ''),
        'trade_name' => (string) ($row['trade_name'] ?? ''),
        'cr_number' => (string) ($row['cr_number'] ?? ''),
        'cr_expiry' => $row['cr_expiry'] ?? null,
        'vat_number' => (string) ($row['vat_number'] ?? ''),
        'national_id' => (string) ($row['national_id'] ?? ''),
        'owner_name' => (string) ($row['owner_name'] ?? ''),
        'owner_phone' => (string) ($row['owner_phone'] ?? ''),
        'owner_email' => (string) ($row['owner_email'] ?? ''),
        'national_address' => (string) ($row['national_address'] ?? ''),
        'city' => (string) ($row['city'] ?? ''),
        'iban' => (string) ($row['iban'] ?? ''),
        'bank_name' => (string) ($row['bank_name'] ?? ''),
        'account_holder_name' => (string) ($row['account_holder_name'] ?? ''),
        'store_domain' => (string) ($row['store_domain'] ?? ''),
        'eauth_certificate_number' => (string) ($row['eauth_certificate_number'] ?? ''),
        'entity_identifier' => (string) ($row['entity_identifier'] ?? ''),
        'activity_description' => (string) ($row['activity_description'] ?? ''),
        'documents' => $docs,
        'doc_hashes' => $hashes,
        'terms_accepted_at' => $row['terms_accepted_at'] ?? null,
        'policy_accepted_at' => $row['policy_accepted_at'] ?? null,
        'attestation_original' => !empty($row['attestation_original']),
        'attestation_no_duplicate' => !empty($row['attestation_no_duplicate']),
        'submitted_at' => $row['submitted_at'] ?? null,
        'reviewed_at' => $row['reviewed_at'] ?? null,
        'reviewed_by' => (string) ($row['reviewed_by'] ?? ''),
        'review_reason' => (string) ($row['review_reason'] ?? ''),
        'version' => (int) ($row['version'] ?? 1),
        'created_at' => $row['created_at'] ?? null,
        'updated_at' => $row['updated_at'] ?? null,
    ];
}

/**
 * @param array<string,mixed> $input
 * @return array{ok:bool,message?:string,data?:array<string,mixed>}
 */
function souq_kyc_validate_payload(array $input, bool $forSubmit): array
{
    $businessType = trim((string) ($input['business_type'] ?? 'establishment'));
    $allowedTypes = ['establishment', 'company', 'freelancer', 'nonprofit'];
    if (!in_array($businessType, $allowedTypes, true)) {
        return ['ok' => false, 'message' => 'Invalid business_type.'];
    }

    $docs = $input['documents'] ?? [];
    if (!is_array($docs)) {
        $docs = [];
    }

    if (!$forSubmit) {
        return ['ok' => true, 'data' => ['business_type' => $businessType, 'documents' => $docs]];
    }

    $requiredFields = [
        'legal_name_ar',
        'owner_name',
        'owner_phone',
        'owner_email',
        'city',
        'national_id',
        'iban',
        'bank_name',
        'account_holder_name',
    ];
    foreach ($requiredFields as $field) {
        if (trim((string) ($input[$field] ?? '')) === '') {
            return ['ok' => false, 'message' => "Missing required field: {$field}"];
        }
    }

    // KSA: CR required for مؤسسة / شركة only. Freelancer = وثيقة عمل حر. Nonprofit = license docs.
    if (
        in_array($businessType, ['establishment', 'company'], true)
        && trim((string) ($input['cr_number'] ?? '')) === ''
    ) {
        return ['ok' => false, 'message' => 'Commercial registration number is required for establishments and companies.'];
    }

    // eauth_certificate_number + entity_identifier = optional (Saudi Business Center)

    if (empty($input['attestation_original']) || empty($input['attestation_no_duplicate'])) {
        return ['ok' => false, 'message' => 'Original and non-duplicate attestations are required.'];
    }
    if (empty($input['terms_accepted']) || empty($input['policy_accepted'])) {
        return ['ok' => false, 'message' => 'Terms and regulation policy must be accepted.'];
    }

    $requiredDocs = match ($businessType) {
        'company' => [
            'commercial_registration',
            'national_id_front',
            'articles_of_association',
            'chamber_of_commerce_letter',
            'iban_certificate',
            'national_address',
        ],
        'freelancer' => [
            'freelance_certificate',
            'national_id_front',
            'iban_certificate',
            'national_address',
        ],
        'nonprofit' => [
            'association_license',
            'national_id_front',
            'iban_certificate',
            'national_address',
            'board_decision',
        ],
        default => [
            'commercial_registration',
            'national_id_front',
            'iban_certificate',
            'national_address',
        ],
    };

    foreach ($requiredDocs as $docKey) {
        $url = trim((string) ($docs[$docKey]['url'] ?? $docs[$docKey] ?? ''));
        if ($url === '') {
            return ['ok' => false, 'message' => "Missing required document: {$docKey}"];
        }
    }

    return ['ok' => true, 'data' => ['business_type' => $businessType, 'documents' => $docs]];
}

/**
 * Detect duplicate document hashes across other stores (platform-wide).
 *
 * @param array<string,string> $hashes
 * @return list<string>
 */
function souq_kyc_find_duplicate_hashes(PDO $pdo, string $storeId, array $hashes): array
{
    $dupes = [];
    $clean = [];
    foreach ($hashes as $key => $hash) {
        $h = strtolower(trim((string) $hash));
        if ($h !== '' && preg_match('/^[a-f0-9]{32,128}$/', $h)) {
            $clean[(string) $key] = $h;
        }
    }
    if ($clean === []) {
        return [];
    }

    try {
        $st = $pdo->prepare(
            'SELECT store_id, doc_hashes_json FROM store_kyc_submissions WHERE store_id <> ? AND doc_hashes_json IS NOT NULL AND doc_hashes_json <> \'\''
        );
        $st->execute([$storeId]);
        while ($row = $st->fetch(PDO::FETCH_ASSOC)) {
            $other = json_decode((string) ($row['doc_hashes_json'] ?? ''), true);
            if (!is_array($other)) {
                continue;
            }
            foreach ($clean as $key => $hash) {
                foreach ($other as $oHash) {
                    if (strtolower(trim((string) $oHash)) === $hash) {
                        $dupes[] = $key;
                    }
                }
            }
        }
    } catch (Throwable $e) {
        return [];
    }

    return array_values(array_unique($dupes));
}

/**
 * @return bool true if handled
 */
function souq_store_kyc_dispatch(PDO $pdo, string $uri, string $method, string $storeId, array $input): bool
{
    souq_ensure_store_kyc_tables($pdo);

    $portal = strtolower(trim((string) ($_SERVER['HTTP_X_PORTAL'] ?? '')));

    // ── Store: get / save draft / submit ──
    if ($uri === '/store/kyc' && $method === 'GET') {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }
        $st = $pdo->prepare('SELECT * FROM store_kyc_submissions WHERE store_id = ? LIMIT 1');
        $st->execute([$storeId]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            echo json_encode([
                'data' => null,
                'meta' => [
                    'status' => 'not_started',
                    'source' => 'store_kyc_submissions',
                ],
            ], JSON_UNESCAPED_UNICODE);
            return true;
        }
        echo json_encode([
            'data' => souq_kyc_normalize_row($row),
            'meta' => ['source' => 'store_kyc_submissions'],
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    if ($uri === '/store/kyc' && ($method === 'POST' || $method === 'PUT')) {
        if ($storeId === '') {
            http_response_code(422);
            echo json_encode(['message' => 'store_id is required.']);
            return true;
        }

        $action = strtolower(trim((string) ($input['action'] ?? 'save')));
        $forSubmit = $action === 'submit';
        $validated = souq_kyc_validate_payload($input, $forSubmit);
        if (!$validated['ok']) {
            http_response_code(422);
            echo json_encode(['message' => $validated['message'] ?? 'Validation failed.']);
            return true;
        }

        $docs = $validated['data']['documents'] ?? [];
        $hashesIn = $input['doc_hashes'] ?? [];
        if (!is_array($hashesIn)) {
            $hashesIn = [];
        }
        /** @var array<string,string> $hashMap */
        $hashMap = [];
        foreach ($hashesIn as $k => $v) {
            $hashMap[(string) $k] = strtolower(trim((string) $v));
        }

        if ($forSubmit && $hashMap !== []) {
            $dupes = souq_kyc_find_duplicate_hashes($pdo, $storeId, $hashMap);
            if ($dupes !== []) {
                http_response_code(409);
                echo json_encode([
                    'message' => 'Duplicate documents detected across another merchant submission.',
                    'duplicate_keys' => $dupes,
                ], JSON_UNESCAPED_UNICODE);
                return true;
            }
        }

        $existingSt = $pdo->prepare('SELECT * FROM store_kyc_submissions WHERE store_id = ? LIMIT 1');
        $existingSt->execute([$storeId]);
        $existing = $existingSt->fetch(PDO::FETCH_ASSOC) ?: null;

        if ($existing && in_array((string) ($existing['status'] ?? ''), ['pending', 'under_review', 'approved'], true) && $forSubmit) {
            if ((string) $existing['status'] === 'approved') {
                http_response_code(422);
                echo json_encode(['message' => 'KYC already approved. Contact Master to reopen.']);
                return true;
            }
            if ((string) $existing['status'] === 'pending' || (string) $existing['status'] === 'under_review') {
                http_response_code(422);
                echo json_encode(['message' => 'KYC already submitted and awaiting Master review.']);
                return true;
            }
        }

        $now = date('Y-m-d H:i:s');
        $id = $existing ? (string) $existing['id'] : ('kyc-' . bin2hex(random_bytes(8)));
        $status = $forSubmit
            ? 'pending'
            : (string) ($existing['status'] ?? 'draft');
        if (!$forSubmit && in_array($status, ['rejected', 'needs_resubmit'], true)) {
            $status = 'draft';
        }
        if ($forSubmit) {
            $status = 'pending';
        }

        $version = $existing ? ((int) ($existing['version'] ?? 1) + ($forSubmit ? 1 : 0)) : 1;
        if ($version < 1) {
            $version = 1;
        }

        $payload = [
            $id,
            $storeId,
            (string) ($validated['data']['business_type'] ?? 'establishment'),
            $status,
            trim((string) ($input['legal_name_ar'] ?? '')) ?: null,
            trim((string) ($input['legal_name_en'] ?? '')) ?: null,
            trim((string) ($input['trade_name'] ?? '')) ?: null,
            trim((string) ($input['cr_number'] ?? '')) ?: null,
            trim((string) ($input['cr_expiry'] ?? '')) ?: null,
            trim((string) ($input['vat_number'] ?? '')) ?: null,
            trim((string) ($input['national_id'] ?? '')) ?: null,
            trim((string) ($input['owner_name'] ?? '')) ?: null,
            trim((string) ($input['owner_phone'] ?? '')) ?: null,
            strtolower(trim((string) ($input['owner_email'] ?? ''))) ?: null,
            trim((string) ($input['national_address'] ?? '')) ?: null,
            trim((string) ($input['city'] ?? '')) ?: null,
            strtoupper(preg_replace('/\s+/', '', (string) ($input['iban'] ?? ''))) ?: null,
            trim((string) ($input['bank_name'] ?? '')) ?: null,
            trim((string) ($input['account_holder_name'] ?? '')) ?: null,
            trim((string) ($input['store_domain'] ?? '')) ?: null,
            trim((string) ($input['eauth_certificate_number'] ?? '')) ?: null,
            trim((string) ($input['entity_identifier'] ?? '')) ?: null,
            trim((string) ($input['activity_description'] ?? '')) ?: null,
            json_encode($docs, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            json_encode($hashMap, JSON_UNESCAPED_UNICODE),
            $forSubmit || !empty($input['terms_accepted']) ? $now : ($existing['terms_accepted_at'] ?? null),
            $forSubmit || !empty($input['policy_accepted']) ? $now : ($existing['policy_accepted_at'] ?? null),
            !empty($input['attestation_original']) ? 1 : 0,
            !empty($input['attestation_no_duplicate']) ? 1 : 0,
            $forSubmit ? $now : ($existing['submitted_at'] ?? null),
            $version,
            $existing['created_at'] ?? $now,
            $now,
        ];

        if ($existing) {
            $pdo->prepare(
                'UPDATE store_kyc_submissions SET
                    business_type=?, status=?, legal_name_ar=?, legal_name_en=?, trade_name=?,
                    cr_number=?, cr_expiry=?, vat_number=?, national_id=?, owner_name=?, owner_phone=?, owner_email=?,
                    national_address=?, city=?, iban=?, bank_name=?, account_holder_name=?, store_domain=?,
                    eauth_certificate_number=?, entity_identifier=?,
                    activity_description=?, documents_json=?, doc_hashes_json=?,
                    terms_accepted_at=?, policy_accepted_at=?, attestation_original=?, attestation_no_duplicate=?,
                    submitted_at=?, reviewed_at=NULL, reviewed_by=NULL, review_reason=NULL,
                    version=?, updated_at=?
                 WHERE store_id=?'
            )->execute([
                $payload[2], $payload[3], $payload[4], $payload[5], $payload[6],
                $payload[7], $payload[8], $payload[9], $payload[10], $payload[11], $payload[12], $payload[13],
                $payload[14], $payload[15], $payload[16], $payload[17], $payload[18], $payload[19],
                $payload[20], $payload[21],
                $payload[22], $payload[23], $payload[24],
                $payload[25], $payload[26], $payload[27], $payload[28],
                $payload[29], $payload[30], $payload[32],
                $storeId,
            ]);
        } else {
            $pdo->prepare(
                'INSERT INTO store_kyc_submissions (
                    id, store_id, business_type, status, legal_name_ar, legal_name_en, trade_name,
                    cr_number, cr_expiry, vat_number, national_id, owner_name, owner_phone, owner_email,
                    national_address, city, iban, bank_name, account_holder_name, store_domain,
                    eauth_certificate_number, entity_identifier,
                    activity_description, documents_json, doc_hashes_json,
                    terms_accepted_at, policy_accepted_at, attestation_original, attestation_no_duplicate,
                    submitted_at, version, created_at, updated_at
                ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
            )->execute($payload);
        }

        // Mirror a summary row into legacy Master verification queue (best-effort).
        if ($forSubmit && function_exists('souq_table_exists') && souq_table_exists($pdo, 'account_verification_queue')) {
            try {
                $verId = 'ver-kyc-' . substr(hash('sha256', $storeId . '|' . $version), 0, 16);
                $pdo->prepare(
                    'INSERT INTO account_verification_queue
                     (id, store_id, merchant_email, merchant_name, doc_type, status, notes, created_at, updated_at)
                     VALUES (?,?,?,?,?,?,?,?,?)
                     ON DUPLICATE KEY UPDATE status=VALUES(status), notes=VALUES(notes), updated_at=VALUES(updated_at)'
                )->execute([
                    $verId,
                    $storeId,
                    strtolower(trim((string) ($input['owner_email'] ?? ''))) ?: null,
                    trim((string) ($input['owner_name'] ?? '')) ?: null,
                    'kyc_full_pack',
                    'pending',
                    'Full KSA KYC submission v' . $version,
                    $now,
                    $now,
                ]);
            } catch (Throwable $e) {
                // non-blocking
            }
        }

        if (function_exists('souq_audit_write')) {
            souq_audit_write(
                $pdo,
                $storeId,
                $forSubmit ? 'kyc.submit' : 'kyc.save',
                'store_kyc_submissions',
                $id,
                ['status' => $status, 'version' => $version]
            );
        }

        $st = $pdo->prepare('SELECT * FROM store_kyc_submissions WHERE store_id = ? LIMIT 1');
        $st->execute([$storeId]);
        $saved = $st->fetch(PDO::FETCH_ASSOC) ?: [];
        echo json_encode([
            'ok' => true,
            'data' => souq_kyc_normalize_row($saved),
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    // ── Master: list / detail / review ──
    if ($uri === '/master/kyc' && $method === 'GET') {
        if ($portal !== 'master') {
            http_response_code(403);
            echo json_encode(['message' => 'Master portal required.']);
            return true;
        }
        if (!function_exists('souq_require_master_bearer_ops')) {
            require_once __DIR__ . '/master_phase1_ops.php';
        }
        if (!souq_require_master_bearer_ops($pdo)) {
            return true;
        }

        $status = trim((string) ($_GET['status'] ?? ''));
        $qStore = trim((string) ($_GET['store_id'] ?? ''));
        $sql = 'SELECT * FROM store_kyc_submissions WHERE 1=1';
        $params = [];
        if ($status !== '') {
            $sql .= ' AND status = ?';
            $params[] = $status;
        }
        if ($qStore !== '') {
            $sql .= ' AND store_id = ?';
            $params[] = $qStore;
        }
        $sql .= ' ORDER BY COALESCE(submitted_at, updated_at) DESC LIMIT 200';
        $st = $pdo->prepare($sql);
        $st->execute($params);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC) ?: [];
        $data = array_map('souq_kyc_normalize_row', $rows);
        echo json_encode([
            'data' => $data,
            'meta' => [
                'total' => count($data),
                'source' => 'store_kyc_submissions',
                'pending' => count(array_filter($data, static fn ($r) => ($r['status'] ?? '') === 'pending')),
            ],
        ], JSON_UNESCAPED_UNICODE);
        return true;
    }

    if (preg_match('#^/master/kyc/([^/]+)$#', $uri, $m) && $method === 'GET') {
        if ($portal !== 'master') {
            http_response_code(403);
            echo json_encode(['message' => 'Master portal required.']);
            return true;
        }
        if (!function_exists('souq_require_master_bearer_ops')) {
            require_once __DIR__ . '/master_phase1_ops.php';
        }
        if (!souq_require_master_bearer_ops($pdo)) {
            return true;
        }
        $idOrStore = $m[1];
        $st = $pdo->prepare('SELECT * FROM store_kyc_submissions WHERE id = ? OR store_id = ? LIMIT 1');
        $st->execute([$idOrStore, $idOrStore]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            http_response_code(404);
            echo json_encode(['message' => 'KYC submission not found.', 'data' => null]);
            return true;
        }
        echo json_encode(['data' => souq_kyc_normalize_row($row)], JSON_UNESCAPED_UNICODE);
        return true;
    }

    if (preg_match('#^/master/kyc/([^/]+)$#', $uri, $m) && $method === 'PATCH') {
        if ($portal !== 'master') {
            http_response_code(403);
            echo json_encode(['message' => 'Master portal required.']);
            return true;
        }
        if (!function_exists('souq_require_master_bearer_ops')) {
            require_once __DIR__ . '/master_phase1_ops.php';
        }
        if (!souq_require_master_bearer_ops($pdo)) {
            return true;
        }

        $idOrStore = $m[1];
        $status = trim((string) ($input['status'] ?? ''));
        $reason = trim((string) ($input['reason'] ?? ''));
        $allowed = ['under_review', 'approved', 'rejected', 'needs_resubmit'];
        if (!in_array($status, $allowed, true)) {
            http_response_code(422);
            echo json_encode(['message' => 'Invalid status.']);
            return true;
        }
        if (in_array($status, ['rejected', 'needs_resubmit'], true) && $reason === '') {
            http_response_code(422);
            echo json_encode(['message' => 'Reason required for reject / resubmit.']);
            return true;
        }

        $st = $pdo->prepare('SELECT * FROM store_kyc_submissions WHERE id = ? OR store_id = ? LIMIT 1');
        $st->execute([$idOrStore, $idOrStore]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            http_response_code(404);
            echo json_encode(['message' => 'KYC submission not found.']);
            return true;
        }

        $now = date('Y-m-d H:i:s');
        $pdo->prepare(
            'UPDATE store_kyc_submissions
             SET status = ?, review_reason = ?, reviewed_by = ?, reviewed_at = ?, updated_at = ?
             WHERE id = ?'
        )->execute([
            $status,
            $reason !== '' ? $reason : null,
            'master',
            $now,
            $now,
            (string) $row['id'],
        ]);

        if (function_exists('souq_table_exists') && souq_table_exists($pdo, 'account_verification_queue')) {
            try {
                $pdo->prepare(
                    'UPDATE account_verification_queue
                     SET status = ?, reason = ?, reviewed_by = ?, updated_at = ?
                     WHERE store_id = ? AND doc_type = ?'
                )->execute([
                    $status === 'needs_resubmit' ? 'rejected' : $status,
                    $reason !== '' ? $reason : null,
                    'master',
                    $now,
                    (string) $row['store_id'],
                    'kyc_full_pack',
                ]);
            } catch (Throwable $e) {
                // non-blocking
            }
        }

        if (function_exists('souq_audit_write')) {
            souq_audit_write($pdo, (string) $row['store_id'], 'kyc.' . $status, 'store_kyc_submissions', (string) $row['id'], [
                'reason' => $reason,
            ]);
        }

        $st2 = $pdo->prepare('SELECT * FROM store_kyc_submissions WHERE id = ? LIMIT 1');
        $st2->execute([(string) $row['id']]);
        $fresh = $st2->fetch(PDO::FETCH_ASSOC) ?: $row;
        echo json_encode(['ok' => true, 'data' => souq_kyc_normalize_row($fresh)], JSON_UNESCAPED_UNICODE);
        return true;
    }

    return false;
}
