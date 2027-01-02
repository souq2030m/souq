<?php
/** Server-side check of theme pack JSON. Mirrors src/themes/themePack/themePackSchema.ts. */
declare(strict_types=1);

require_once __DIR__ . '/theme_pack_schema.php';

function souq_tp_re(string $re, mixed $v): bool
{
    return is_string($v) && preg_match('~' . $re . '~D', $v) === 1;
}

function souq_tp_fail(array &$c, string $path, string $msg): void
{
    if (count($c['errors']) < 20) {
        $c['errors'][] = "{$path}: {$msg}";
    }
}

function souq_tp_check(array $r, mixed $v, string $p, array &$c): void
{
    $pat = $c['schema']['patterns'];
    $ok = true;
    switch ($r['t']) {
        case 'text':
            $ok = is_string($v) && mb_strlen($v) <= $r['max'] && !souq_tp_re($pat['html'], $v);
            break;
        case 'num':
            $ok = is_int($v) && $v >= $r['min'] && $v <= $r['max'];
            break;
        case 'bool':
            $ok = is_bool($v);
            break;
        case 'enum':
            $ok = in_array($v, $r['v'], true);
            break;
        case 're':
            $ok = souq_tp_re($r['re'], $v);
            break;
        case 'color':
        case 'link':
            $ok = souq_tp_re($pat[$r['t']], $v);
            break;
        case 'image':
            $ok = souq_tp_re($pat['stored'], $v) && in_array(explode('/', $v)[3], $c['dirs'], true);
            break;
        case 'block':
            if ($c['depth'] >= 6) {
                $ok = false;
                break;
            }
            $c['depth']++;
            souq_tp_check($c['schema']['block'], $v, $p, $c);
            $c['depth']--;
            return;
        case 'list':
            if (!is_array($v) || !array_is_list($v) || count($v) < $r['min'] || count($v) > $r['max']) {
                $ok = false;
                break;
            }
            foreach ($v as $i => $item) {
                souq_tp_check($r['of'], $item, "{$p}[{$i}]", $c);
            }
            return;
        case 'kind':
            $kind = is_array($v) ? ($v[$r['key']] ?? null) : null;
            if (!is_string($kind) || !isset($r['kinds'][$kind])) {
                souq_tp_fail($c, "{$p}.{$r['key']}", 'invalid');
                return;
            }
            souq_tp_check(['t' => 'obj', 'f' => $r['kinds'][$kind]], $v, $p, $c);
            return;
        case 'obj':
            if (!is_array($v) || ($v !== [] && array_is_list($v))) {
                $ok = false;
                break;
            }
            $known = [];
            foreach ($r['f'] as $raw => $rule) {
                $key = rtrim($raw, '?');
                $known[$key] = true;
                if (array_key_exists($key, $v)) {
                    souq_tp_check($rule, $v[$key], "{$p}.{$key}", $c);
                } elseif ($key === $raw) {
                    souq_tp_fail($c, "{$p}.{$key}", 'required');
                }
            }
            foreach (array_diff_key($v, $known) as $key => $_) {
                souq_tp_fail($c, $p . '.' . substr((string) $key, 0, 40), 'unknown field');
            }
            return;
    }
    if (!$ok) {
        souq_tp_fail($c, $p, 'invalid ' . $r['t']);
    }
}

/** @param list<string> $dirs upload folders this pack may reference */
function souq_tp_validate(mixed $pack, array $dirs): array
{
    static $schema = null;
    $schema ??= json_decode(SOUQ_TP_SCHEMA, true);
    $c = ['schema' => $schema, 'errors' => [], 'depth' => 0, 'dirs' => $dirs];
    souq_tp_check($schema['root'], $pack, 'theme', $c);
    if ($c['errors']) {
        return $c['errors'];
    }
    if (strlen($pack['id']) > 48 || preg_match('/selia|souq-blank|souq-common|global-foundation|global-color-fonts|commerce-starter|flora-luxe|makkah-royal|blossom-cream|bridal-elegance|umrah-spiritual|mecca-gifts/', $pack['id'])) {
        return ['theme.id: reserved or too long'];
    }
    $pages = $pack['customPages'] ?? [];
    foreach ([$pack['sections'], $pages, ...array_column($pages, 'sections')] as $group) {
        $ids = array_column($group, 'id');
        if (count($ids) !== count(array_unique($ids))) {
            return ['theme.sections: duplicate id'];
        }
    }
    return [];
}

/** JSON for storage; empty objects must survive the round trip. */
function souq_tp_encode(array $pack): string
{
    $fix = static function (array $node) use (&$fix): array {
        foreach ($node as $k => $v) {
            if (is_array($v)) {
                $node[$k] = $v === [] ? new stdClass() : $fix($v);
            }
        }
        return $node;
    };
    return (string) json_encode($fix($pack), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
}
