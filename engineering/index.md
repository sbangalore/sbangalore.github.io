---
layout: page
title: Engineering
permalink: /engineering/
---

I work on ML inference at Baseten. This is a selection of systems I’ve designed and built, covering production serving and on-device deployment.

[Companies and ventures]({{ '/companies/' | relative_url }})

## Caching model outputs at scale

At Apple, I designed multi-region model-output caching with cascading invalidation. My [public résumé]({{ '/Sean_Bangalore_Resume.pdf' | relative_url }}) reports 40% fewer GPU inference requests and more than $10 million in estimated annual infrastructure savings from caching and serving optimization.

[Read the engineering case study]({{ '/engineering/ml-output-caching/' | relative_url }})

## ML serving and query understanding {#ml-serving}

I was the technical owner of the ML serving orchestration layer at Apple. I defined latency and reliability standards, led the roadmap from pilot to production, and built a self-service platform for teams to benchmark and profile their workloads.

I also architected a query understanding system serving more than seven million queries per day at under 55 ms as reported in my résumé. It combined streaming inference, batch processing, and an online feature store.

## On-device model deployment {#on-device}

I founded Octomil and built its inference SDKs, fleet orchestration server, and CLI. Octomil packages models for multiple runtimes and supports device-cohort releases, holds, rollback, and cloud fallback when a device cannot run a workload.

[Octomil developer documentation](https://docs.octomil.com/) · [Public repositories](https://github.com/octomil)
