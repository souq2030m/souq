<?php

namespace App\Services\Social;

use Illuminate\Support\Facades\Http;

final class BundleSocialClient
{
    public const BASE = 'https://api.bundle.social/api/v1';

    /** @return array{ok:bool,status:int,json:mixed,error:?string,latency_ms:int} */
    public function request(string $apiKey, string $method, string $path, array $query = [], ?array $body = null): array
    {
        $url = self::BASE . '/' . ltrim($path, '/');
        $started = (int) floor(microtime(true) * 1000);
        try {
            $pending = Http::timeout(25)
                ->acceptJson()
                ->withHeaders(['x-api-key' => $apiKey]);
            $method = strtoupper($method);
            $response = match ($method) {
                'GET' => $pending->get($url, $query),
                'DELETE' => $pending->send('DELETE', $url, ['query' => $query, 'json' => $body ?? []]),
                'PUT' => $pending->put($url, $body ?? []),
                'PATCH' => $pending->patch($url, $body ?? []),
                default => $pending->post($url, $body ?? []),
            };
            $json = $response->json();

            return [
                'ok' => $response->successful(),
                'status' => $response->status(),
                'json' => $json,
                'error' => $response->successful() ? null : $this->errorMessage($json, $response->body()),
                'latency_ms' => max(0, (int) floor(microtime(true) * 1000) - $started),
            ];
        } catch (\Throwable $e) {
            return [
                'ok' => false,
                'status' => 502,
                'json' => null,
                'error' => $e->getMessage(),
                'latency_ms' => max(0, (int) floor(microtime(true) * 1000) - $started),
            ];
        }
    }

    private function errorMessage(mixed $json, string $raw): string
    {
        if (is_array($json)) {
            foreach (['message', 'error', 'detail'] as $key) {
                if (! empty($json[$key]) && is_string($json[$key])) {
                    return $json[$key];
                }
            }
        }

        return $raw !== '' ? mb_substr($raw, 0, 400) : 'bundle.social request failed';
    }
}
