import { defineConfig } from 'vite'
import vue2 from '@vitejs/plugin-vue2'
import fs from 'fs'
import path from 'path'

// 检查是否有自定义证书
const httpsOptions = process.env.HTTPS === 'true' ? (() => {
  const keyPath = path.resolve('certs/key.pem')
  const certPath = path.resolve('certs/cert.pem')

  if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
    return {
      key: fs.readFileSync(keyPath),
      cert: fs.readFileSync(certPath)
    }
  }
  return true // 使用Vite默认的自签名证书
})() : false

export default defineConfig({
  plugins: [
    vue2()
  ],
  resolve: {
    alias: {
      '@': '/src'
    }
  },
  server: {
    port: 3000,
    host: true,
    https: httpsOptions,
    headers: {
      // 只在安全上下文中设置这些headers
      ...(process.env.NODE_ENV === 'production' || process.env.HTTPS === 'true' ? {
        'Cross-Origin-Embedder-Policy': 'require-corp',
        'Cross-Origin-Opener-Policy': 'same-origin'
      } : {})
    },
    proxy: {
      // WHEP代理 - 解决CORS问题
      '/api/whep': {
        target: 'http://10.60.9.92:1985',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/whep/, '/rtc/v1/whep'),
        configure: (proxy, options) => {
          proxy.on('proxyReq', (proxyReq, req, res) => {
            console.log('代理请求:', req.method, req.url, '-> ', options.target + proxyReq.path)
          })
          proxy.on('proxyRes', (proxyRes, req, res) => {
            // 添加CORS头
            proxyRes.headers['Access-Control-Allow-Origin'] = '*'
            proxyRes.headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS, PUT, DELETE'
            proxyRes.headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization'
            console.log('代理响应:', proxyRes.statusCode, req.url)
          })
          proxy.on('error', (err, req, res) => {
            console.error('代理错误:', err.message)
          })
        }
      }
    }
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          onnx: ['onnxruntime-web']
        }
      },
      external: ['fs', 'path', 'util']
    }
  },
  optimizeDeps: {
    include: ['onnxruntime-web'],
    exclude: ['onnxruntime-web/webgpu']
  },
  // 配置 WASM 和 ONNX 文件加载
  assetsInclude: ['**/*.wasm', '**/*.onnx']
})
