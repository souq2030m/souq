<?php

namespace App\Console\Commands;

use App\Models\SocialAccount;
use App\Services\Social\TikTokOAuthService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Schema;

/**
 * Refresh TikTok access tokens before expiry (per store_id).
 * Hostinger cron: php artisan schedule:run (or social:tiktok-refresh).
 */
class RefreshTikTokTokens extends Command
{
    protected $signature = 'social:tiktok-refresh {--minutes=30} {--limit=50}';

    protected $description = 'Refresh TikTok OAuth access tokens nearing expiry (store_id isolated)';

    public function handle(TikTokOAuthService $oauth): int
    {
        if (! Schema::hasTable('social_accounts')) {
            $this->warn('social_accounts missing');

            return self::SUCCESS;
        }

        if (! $oauth->isConfigured()) {
            $this->warn('TikTok OAuth not configured — skip.');

            return self::SUCCESS;
        }

        $minutes = max(5, (int) $this->option('minutes'));
        $limit = max(1, (int) $this->option('limit'));

        $q = SocialAccount::query()
            ->where('platform', 'tiktok')
            ->where('is_connected', true)
            ->whereNotNull('refresh_token')
            ->where(function ($inner) use ($minutes) {
                $inner->whereNull('token_expires_at')
                    ->orWhere('token_expires_at', '<=', now()->addMinutes($minutes));
            })
            ->orderBy('token_expires_at')
            ->limit($limit);

        $rows = $q->get();
        if ($rows->isEmpty()) {
            $this->info('No TikTok tokens need refresh.');

            return self::SUCCESS;
        }

        $ok = 0;
        $fail = 0;
        foreach ($rows as $account) {
            $account->makeVisible(['access_token', 'refresh_token']);
            $res = $oauth->refreshAccount($account);
            if ($res['ok'] ?? false) {
                $ok++;
            } else {
                $fail++;
                $this->warn(($account->store_id ?? '?').': '.($res['message'] ?? 'refresh failed'));
            }
        }

        $this->info("TikTok refresh done — ok={$ok} fail={$fail}");

        return self::SUCCESS;
    }
}
