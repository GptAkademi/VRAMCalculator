# VRAM Calculator - AI Model Memory Analyzer

Modern ve kullanımı kolay bir web uygulaması ile AI modellerinizin VRAM ihtiyacını hesaplayın.

## Özellikler

- **🎯 Dosya Desteği**: config.json, model.safetensors.index.json gibi metadata dosyalarını analiz edin
- **⚙️ Manuel Giriş**: Model parametrelerini kendiniz girerek hesaplama yapın
- **🎨 Modern Arayüz**: Cyberpunk tarzı, animasyonlu ve kullanıcı dostu Türkçe tasarım
- **📊 Detaylı Analiz**: Model ağırlıkları, KV cache, aktivasyonlar ve toplam VRAM hesaplaması
- **🎮 GPU Önerileri**: Modeliniz için uygun GPU'ları otomatik önerir
- **🔧 Precision Seçenekleri**: FP32, FP16, BF16, INT8, INT4, ve 9 farklı GGUF quantization formatı (Q2-Q8)
- **💡 Açıklamalar**: Context window, batch size gibi parametrelerin ne işe yaradığını açıklar
- **⚠️ Akıllı Uyarılar**: Büyük dosya yüklemelerine karşı uyarı sistemi

## Kullanım

### ⚠️ ÖNEMLİ: Hangi Dosyaları Yüklemeli?

**SADECE** şu küçük metadata dosyalarını yükleyin:
- ✅ `config.json` (Hugging Face modelleri, genellikle < 5KB)
- ✅ `model.safetensors.index.json` (SafeTensors index dosyası, genellikle < 100KB)
- ✅ Küçük GGUF metadata dosyaları

**ASLA** şunları yüklemeyin:
- ❌ GB boyutundaki model.safetensors dosyaları
- ❌ GB boyutundaki .bin veya .pth dosyaları
- ❌ Tam model dosyaları

### Basit Kullanım

1. `index.html` dosyasını bir web tarayıcısında açın
2. Model **metadata** dosyalarınızı sürükle-bırak yapın veya "Dosya Seç (Çoklu)" ile yükleyin
   - **Birden fazla dosya seçebilirsiniz!** Örnek: hem `config.json` hem `model.safetensors.index.json`
   - Test için `example-config.json` dosyasını kullanabilirsiniz (LLaMA 7B)
3. Bağlam penceresi (context length) ve precision ayarlarını yapın
4. "VRAM Hesapla" butonuna tıklayın

### Çoklu Dosya Yükleme
Program birden fazla dosyadan bilgi toplayabilir:
- `config.json` + `model.safetensors.index.json` → En doğru hesaplama
- Sadece `config.json` → Parametre sayısını tahmin eder
- Sadece `model.safetensors.index.json` → Dosya boyutundan hesaplar
- Her dosyadan elde edilen bilgiler birleştirilir

### Test İçin Örnek Dosya

Proje `example-config.json` dosyasını içerir (LLaMA 2 7B modeli config'i):
- 7B parametre
- 32 katman
- 4096 hidden size
- Bu dosyayı test için yükleyebilirsiniz

### Manuel Giriş

1. "Manual Input" moduna geçin
2. Model parametrelerini girin:
   - Model Parameters: Örneğin "7B", "13B", "70B"
   - Hidden Size: Model'in hidden dimension boyutu
   - Number of Layers: Transformer katman sayısı
   - Vocabulary Size: Tokenizer vocab boyutu
3. Bağlam penceresi ve batch size ayarlarını yapın
4. Precision seçin ve hesaplayın

## Desteklenen Dosya Formatları

### config.json (Hugging Face)
Hugging Face modellerinin **config.json** dosyalarını destekler:
- 📍 Konum: Model klasöründe `config.json` dosyası
- 📏 Boyut: Genellikle 1-5 KB
- 🔍 Örnekler: LLaMA, Mistral, Qwen, GPT modelleri
- ✨ Okur: `hidden_size`, `num_hidden_layers`, `vocab_size` gibi parametreler

### model.safetensors.index.json
SafeTensors index dosyalarını analiz eder:
- 📍 Konum: Model klasöründe `model.safetensors.index.json`
- 📏 Boyut: Genellikle 10-100 KB
- 🔍 Her tensor'un shape bilgisini içerir
- ✨ Toplam parametre sayısını otomatik hesaplar

### GGUF (llama.cpp)
GGUF metadata dosyalarını okur:
- 📍 Konum: `.gguf` uzantılı dosyalar
- ⚠️ Dikkat: Tam GGUF model dosyaları GB boyutunda olabilir
- 🔍 Llama, GPT-NeoX, MPT mimarileri
- ✨ Dosya adından da parametre sayısını algılar (örn: `model-7B.gguf`)

## Parametrelerin Anlamı

### Context Length (Bağlam Penceresi)
Modelin bir seferde işleyebileceği maksimum token sayısı.
- **2048 tokens**: ~1500 kelime (kısa konuşmalar için yeterli)
- **4096 tokens**: ~3000 kelime (standart kullanım)
- **8192 tokens**: ~6000 kelime (uzun metinler)
- **32768+ tokens**: Çok uzun dokümanlara (daha fazla VRAM gerektirir)

💡 **Not**: Daha büyük context length = daha fazla VRAM kullanımı (özellikle KV cache)

### Batch Size (Parti Boyutu)
Aynı anda kaç prompt işlenecek.
- **1**: Tek kullanıcı (en az VRAM)
- **2-8**: Birkaç paralel istek
- **16+**: Yüksek throughput server'lar için (çok fazla VRAM)

💡 **Not**: Batch size 2 katına çıkarsa VRAM kullanımı da ~2 katına çıkar

### Precision (Hassasiyet)
Model ağırlıklarının saklanma formatı.
- **FP32**: En yüksek kalite, en fazla VRAM (4 bytes/param)
- **FP16/BF16**: İyi kalite, %50 daha az VRAM (2 bytes/param) - **Önerilen**
- **INT8/Q8**: Hafif kalite kaybı, %75 daha az VRAM (1 byte/param)
- **Q6_K**: Çok iyi denge, %84 daha az VRAM (0.65 bytes/param)
- **Q5_K_M**: İyi kalite, %83 daha az VRAM (0.69 bytes/param) - **GGUF için önerilen**
- **Q4_K_M**: Dengeli, %86 daha az VRAM (0.55 bytes/param) - **Popüler**
- **Q3_K_M**: Kabul edilebilir, %89 daha az VRAM (0.43 bytes/param)
- **Q2_K**: Maksimum sıkıştırma, %92 daha az VRAM (0.33 bytes/param) - Kalite kaybı var

## VRAM Hesaplama Formülü

Program şu bileşenleri hesaplar:

1. **Model Weights** (Ağırlıklar): `parameters × bytes_per_parameter`
2. **KV Cache** (Önbellek): `2 × batch_size × context_length × num_layers × hidden_size × 2 bytes`
3. **Activations** (Aktivasyonlar): `batch_size × context_length × hidden_size × 4 × 2 bytes`
4. **Overhead**: Yukarıdaki toplamın ~%20'si (CUDA, sürücü, vb.)

### Precision Boyutları

| Precision | Bytes per Parameter | Kullanım Senaryosu |
|-----------|-------------------|-------------------|
| FP32      | 4 bytes          | En yüksek kalite (araştırma) |
| FP16      | 2 bytes          | Üretim kullanımı (önerilen) |
| BF16      | 2 bytes          | Training için optimize |
| INT8      | 1 byte           | Hızlı inference |
| INT4      | 0.5 bytes        | Sınırlı VRAM |
| Q8_0      | 1.0 bytes        | Yüksek kalite GGUF |
| Q6_K      | 0.65 bytes       | Çok iyi kalite/boyut dengesi |
| Q5_K_M    | 0.69 bytes       | İyi kalite (önerilen GGUF) |
| Q5_K_S    | 0.67 bytes       | Q5_K_M'den biraz daha küçük |
| Q4_K_M    | 0.55 bytes       | Dengeli (popüler) |
| Q4_K_S    | 0.51 bytes       | Q4_K_M'den daha küçük |
| Q3_K_M    | 0.43 bytes       | Kabul edilebilir kalite kaybı |
| Q3_K_S    | 0.40 bytes       | Daha fazla sıkıştırma |
| Q2_K      | 0.33 bytes       | Belirgin kalite kaybı |
| Q2_K_S    | 0.31 bytes       | Maksimum sıkıştırma |

## Paylaşım

Uygulamayı paylaşmak için tüm dosyaları zip'leyin:
```bash
zip -r VRAM-Calculator.zip index.html style.css script.js README.md
```

Alıcı sadece zip'i açıp `index.html` dosyasını tarayıcıda açması yeterli. **Hiçbir sunucu veya kurulum gerekmez!**

## Örnek Kullanım Senaryoları

### Senaryo 1: Kişisel Kullanım - RTX 4090 ile 7B Model
**Hedef**: Evde LLaMA 2 7B modeli çalıştırmak
- Model: LLaMA 2 7B
- Context Length: 4096 (normal konuşmalar için yeterli)
- Batch Size: 1 (tek kullanıcı)
- Precision: FP16
- **Sonuç**: ~16.5 GB VRAM
- **Önerilen GPU**: RTX 4090 (24GB) ✅

### Senaryo 2: Düşük VRAM - RTX 3060 ile 7B Model
**Hedef**: Sınırlı VRAM'le çalıştırmak
- Model: Mistral 7B
- Context Length: 4096
- Batch Size: 1
- Precision: Q4_K_M (quantized)
- **Sonuç**: ~6.5 GB VRAM
- **Önerilen GPU**: RTX 3060 12GB, RTX 4060 Ti 16GB ✅

### Senaryo 3: Production Server - Çoklu Kullanıcı
**Hedef**: API servisi ile aynı anda 8 kullanıcı
- Model: Mistral 7B
- Context Length: 8192 (uzun metinler)
- Batch Size: 8 (paralel işleme)
- Precision: FP16
- **Sonuç**: ~48 GB VRAM
- **Önerilen GPU**: A100 80GB veya 2x RTX 4090 ✅

### Senaryo 4: Büyük Model - 70B Parametreli
**Hedef**: En iyi kaliteyi almak
- Model: LLaMA 2 70B
- Context Length: 4096
- Batch Size: 1
- Precision: FP16
- **Sonuç**: ~160 GB VRAM
- **Önerilen Setup**: 2x A100 80GB (multi-GPU) veya quantization kullan ⚠️

## Teknik Detaylar

- **Tamamen Client-Side**: Tüm hesaplamalar tarayıcıda yapılır, sunucu gerekmez
- **Offline Çalışır**: İnternet bağlantısı gerekmez (sadece fontlar için)
- **Modern Tarayıcılar**: Chrome, Firefox, Safari, Edge desteklenir
- **Responsive**: Mobil ve desktop'ta çalışır

## GPU Veritabanı

Uygulama şu GPU'ları içerir:
- NVIDIA RTX 40 Series (4090, 4080, 4070 Ti)
- NVIDIA RTX 30 Series (3090, 3080)
- NVIDIA Data Center (A100, H100, V100, T4)

## Notlar

- KV cache ve activation hesaplamaları inference (çıkarım) içindir
- Training için VRAM ihtiyacı çok daha fazladır
- Multi-GPU setup'larda model parallelism kullanılabilir
- Quantization (INT8, INT4) model kalitesini düşürebilir ama VRAM'i önemli ölçüde azaltır

## Lisans

Bu proje açık kaynaklıdır ve özgürce kullanılabilir.

## Katkıda Bulunma

Hata bulursanız veya öneriniz varsa lütfen bildirin!
