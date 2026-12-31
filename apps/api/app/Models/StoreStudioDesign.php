<?php

namespace App\Models;

use App\Models\Concerns\BelongsToStore;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Http;

class StoreStudioDesign extends Model
{
    use BelongsToStore;

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'store_id',
        'editor_type',
        'category',
        'title',
        'width',
        'height',
        'design_json',
        'preview_media_id',
        'source',
    ];

    protected $casts = [
        'design_json' => 'array',
        'width' => 'integer',
        'height' => 'integer',
    ];

    /** Restore images that the live gateway (public/api/studio_design_media.php) moved to files. */
    public function getDesignJsonAttribute(?string $value): ?array
    {
        if ($value !== null && str_contains($value, '"souq-media:')) {
            $types = ['png' => 'png', 'jpg' => 'jpeg', 'webp' => 'webp', 'gif' => 'gif'];
            $cache = [];
            $value = preg_replace_callback(
                '#"souq-media:([A-Za-z0-9_-]{1,64})\\\\?/([a-f0-9]{64})\.(png|jpg|webp|gif)"#',
                static function (array $m) use ($types, &$cache): string {
                    $path = "/api/studio_design_media.php?s={$m[1]}&f={$m[2]}.{$m[3]}";
                    if (isset($cache[$path])) {
                        return $cache[$path];
                    }
                    foreach (['https://mieraf-ksa.com', 'https://giftshop-sa.com'] as $origin) {
                        $bin = rescue(fn () => Http::timeout(30)->get($origin.$path)->body(), '', false);
                        if (hash('sha256', $bin) === $m[2]) {
                            return $cache[$path] = '"data:image/'.$types[$m[3]].';base64,'.base64_encode($bin).'"';
                        }
                    }
                    throw new \RuntimeException('Design image is unavailable.');
                },
                $value
            );
        }

        return $this->fromJson($value);
    }
}
