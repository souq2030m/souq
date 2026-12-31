<?php
/**
 * Keeps large embedded design images as files under /images/uploads/<store>/studio/.
 * The API still exchanges data URLs, so editors see no change.
 * Both hosts share one database: a file missing here is copied from the peer host.
 */
declare(strict_types=1);

const SOUQ_SDM_TYPES = ['png' => 'png', 'jpg' => 'jpeg', 'webp' => 'webp', 'gif' => 'gif'];
const SOUQ_SDM_HOSTS = ['mieraf-ksa.com', 'giftshop-sa.com'];
const SOUQ_SDM_MIN = 20000;

function souq_sdm_path(string $ref): string
{
    [$store, $file] = explode('/', $ref, 2);
    return dirname(__DIR__) . "/images/uploads/{$store}/studio/{$file}";
}

function souq_sdm_write(string $path, string $bin): bool
{
    if (is_file($path) && filesize($path) === strlen($bin)) {
        return true;
    }
    $dir = dirname($path);
    if (!is_dir($dir) && !@mkdir($dir, 0755, true) && !is_dir($dir)) {
        return false;
    }
    $tmp = $path . '.' . bin2hex(random_bytes(4)) . '.tmp';
    if (@file_put_contents($tmp, $bin) === strlen($bin) && @rename($tmp, $path)) {
        return true;
    }
    @unlink($tmp);
    return false;
}

/** Only hosts that peers can reach may move images out of the shared database. */
function souq_sdm_enabled(): bool
{
    foreach (SOUQ_SDM_HOSTS as $host) {
        if (str_contains(__DIR__, "/domains/{$host}/")) {
            return true;
        }
    }
    return false;
}

function souq_sdm_encode($design, string $storeId)
{
    $json = json_encode($design, JSON_UNESCAPED_UNICODE);
    if (!is_string($json) || !souq_sdm_enabled() || !preg_match('/^[A-Za-z0-9_-]{1,64}$/', $storeId)) {
        return $json;
    }
    $exts = array_flip(SOUQ_SDM_TYPES);
    $out = preg_replace_callback(
        '#("previewDataUrl":)?"data:image\\\\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+\\\\/=]++)"#',
        static function (array $m) use ($storeId, $exts): string {
            $b64 = str_replace('\\/', '/', $m[3]);
            // Small previews stay inline because the list query reads them directly.
            $min = $m[1] !== '' ? 180000 : SOUQ_SDM_MIN;
            if (strlen($b64) <= $min) {
                return $m[0];
            }
            $bin = base64_decode($b64, true);
            if ($bin === false || base64_encode($bin) !== $b64 || @getimagesizefromstring($bin) === false) {
                return $m[0];
            }
            $ref = $storeId . '/' . hash('sha256', $bin) . '.' . $exts[$m[2]];
            if (!souq_sdm_write(souq_sdm_path($ref), $bin)) {
                return $m[0];
            }
            return $m[1] . '"souq-media:' . $ref . '"';
        },
        $json
    );
    return is_string($out) ? $out : $json;
}

function souq_sdm_read(string $ref): string
{
    $path = souq_sdm_path($ref);
    $bin = is_file($path) ? @file_get_contents($path) : false;
    if (is_string($bin) && $bin !== '') {
        return $bin;
    }
    [$store, $file] = explode('/', $ref, 2);
    $hash = substr($file, 0, 64);
    foreach (SOUQ_SDM_HOSTS as $host) {
        if (str_contains(__DIR__, "/domains/{$host}/") || !function_exists('curl_init')) {
            continue;
        }
        $ch = curl_init("https://{$host}/api/studio_design_media.php?s={$store}&f={$file}");
        curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_TIMEOUT => 30, CURLOPT_USERAGENT => 'souq-media/1.0']);
        $bin = curl_exec($ch);
        curl_close($ch);
        if (is_string($bin) && hash('sha256', $bin) === $hash) {
            souq_sdm_write($path, $bin);
            return $bin;
        }
    }
    // Failing here stops an editor from saving the design without its images.
    throw new RuntimeException('Design image is unavailable.');
}

function souq_sdm_decode(string $json)
{
    if (str_contains($json, '"souq-media:')) {
        $cache = [];
        $json = preg_replace_callback(
            '#"souq-media:([A-Za-z0-9_-]{1,64})\\\\?/([a-f0-9]{64})\.(png|jpg|webp|gif)"#',
            static function (array $m) use (&$cache): string {
                $ref = "{$m[1]}/{$m[2]}.{$m[3]}";
                return $cache[$ref] ??= '"data:image/' . SOUQ_SDM_TYPES[$m[3]] . ';base64,' . base64_encode(souq_sdm_read($ref)) . '"';
            },
            $json
        );
        if ($json === null) {
            throw new RuntimeException('Design could not be read.');
        }
    }
    return json_decode($json, true);
}

// Peer hosts fetch exact bytes here because the CDN recompresses static images.
if (realpath((string) ($_SERVER['SCRIPT_FILENAME'] ?? '')) === __FILE__) {
    $store = (string) ($_GET['s'] ?? '');
    $file = (string) ($_GET['f'] ?? '');
    $path = preg_match('/^[A-Za-z0-9_-]{1,64}$/', $store) && preg_match('/^[a-f0-9]{64}\.(png|jpg|webp|gif)$/', $file)
        ? souq_sdm_path("{$store}/{$file}") : '';
    header('Cache-Control: no-store, no-transform');
    if ($path === '' || !is_file($path)) {
        http_response_code(404);
        exit;
    }
    header('Content-Type: application/octet-stream');
    header('X-Content-Type-Options: nosniff');
    header('Content-Length: ' . filesize($path));
    readfile($path);
    exit;
}
