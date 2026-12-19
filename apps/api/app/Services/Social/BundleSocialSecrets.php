<?php

namespace App\Services\Social;

final class BundleSocialSecrets
{
    public static function encrypt(string $plain): string
    {
        $plain = trim($plain);
        if ($plain === '') {
            return '';
        }
        $key = self::keyBytes();
        if ($key === '') {
            return $plain;
        }
        $iv = random_bytes(16);
        $cipher = openssl_encrypt($plain, 'AES-256-CBC', $key, OPENSSL_RAW_DATA, $iv);
        if ($cipher === false) {
            return $plain;
        }

        return 'bsenc:'.base64_encode($iv.$cipher);
    }

    public static function decrypt(?string $stored): string
    {
        $stored = trim((string) $stored);
        if ($stored === '') {
            return '';
        }
        if (! str_starts_with($stored, 'bsenc:')) {
            return $stored;
        }
        $raw = base64_decode(substr($stored, 6), true);
        if ($raw === false || strlen($raw) < 17) {
            return '';
        }
        $plain = openssl_decrypt(substr($raw, 16), 'AES-256-CBC', self::keyBytes(), OPENSSL_RAW_DATA, substr($raw, 0, 16));

        return is_string($plain) ? $plain : '';
    }

    /** @return array{has_key:bool,masked:string,length:int} */
    public static function mask(?string $stored): array
    {
        $key = self::decrypt($stored);
        if ($key === '') {
            return ['has_key' => false, 'masked' => '', 'length' => 0];
        }
        $len = strlen($key);

        return ['has_key' => true, 'masked' => str_repeat('•', max(8, $len - 4)).substr($key, -4), 'length' => $len];
    }

    private static function keyBytes(): string
    {
        $k = trim((string) env('APP_KEY', ''));
        if ($k === '') {
            return '';
        }

        return hash('sha256', $k, true);
    }
}
