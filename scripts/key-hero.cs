using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class HeroKey4 {
  public static void Run(string src, string dest) {
    using (var loaded = new Bitmap(src))
    using (var bmp = new Bitmap(loaded.Width, loaded.Height, PixelFormat.Format32bppArgb)) {
      using (var g = Graphics.FromImage(bmp)) {
        g.DrawImage(loaded, 0, 0, loaded.Width, loaded.Height);
      }
      int w = bmp.Width;
      int h = bmp.Height;
      var rect = new Rectangle(0, 0, w, h);
      var data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
      int stride = data.Stride;
      byte[] px = new byte[stride * h];
      Marshal.Copy(data.Scan0, px, 0, px.Length);

      bool[] bg = new bool[w * h];
      var queue = new Queue<int>();

      for (int y = 0; y < h; y++) {
        for (int x = 0; x < w; x++) {
          if (x != 0 && y != 0 && x != w - 1 && y != h - 1) continue;
          int i = y * w + x;
          if (IsVoid(px, stride, x, y)) {
            bg[i] = true;
            queue.Enqueue(i);
          }
        }
      }

      int[] dx = { 1, -1, 0, 0 };
      int[] dy = { 0, 0, 1, -1 };
      while (queue.Count > 0) {
        int i = queue.Dequeue();
        int x = i % w;
        int y = i / w;
        for (int k = 0; k < 4; k++) {
          int nx = x + dx[k];
          int ny = y + dy[k];
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          int ni = ny * w + nx;
          if (bg[ni]) continue;
          if (!IsVoid(px, stride, nx, ny)) continue;
          bg[ni] = true;
          queue.Enqueue(ni);
        }
      }

      int minX = w, minY = h, maxX = 0, maxY = 0;
      int kept = 0;
      for (int y = 0; y < h; y++) {
        for (int x = 0; x < w; x++) {
          int o = y * stride + x * 4;
          int i = y * w + x;
          if (bg[i]) {
            px[o + 3] = 0;
            continue;
          }
          kept++;
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
          bool edge = false;
          for (int k = 0; k < 4; k++) {
            int nx = x + dx[k];
            int ny = y + dy[k];
            if (nx < 0 || ny < 0 || nx >= w || ny >= h || bg[ny * w + nx]) edge = true;
          }
          if (edge) {
            int r = px[o + 2], g = px[o + 1], b = px[o];
            int max = Math.Max(r, Math.Max(g, b));
            px[o + 3] = (byte)Math.Max(0, Math.Min(255, (max - 10) * 255 / 36));
          } else {
            px[o + 3] = 255;
          }
        }
      }

      int[] levels = { 40, 70, 100, 140 };
      foreach (int level in levels) {
        int a = w, b = h, c = 0, d = 0, n = 0;
        for (int y = 0; y < h; y++) {
          for (int x = 0; x < w; x++) {
            if (bg[y * w + x]) continue;
            int o = y * stride + x * 4;
            int max = Math.Max(px[o + 2], Math.Max(px[o + 1], px[o]));
            if (max < level) continue;
            n++;
            if (x < a) a = x;
            if (y < b) b = y;
            if (x > c) c = x;
            if (y > d) d = y;
          }
        }
        Console.WriteLine("level " + level + " n " + n + " bbox " + a + "," + b + " " + c + "," + d);
      }

      int[] col = new int[w];
      int[] row = new int[h];
      for (int y = 0; y < h; y++) {
        for (int x = 0; x < w; x++) {
          if (bg[y * w + x]) continue;
          int o = y * stride + x * 4;
          int max = Math.Max(px[o + 2], Math.Max(px[o + 1], px[o]));
          if (max < 90) continue;
          col[x]++;
          row[y]++;
        }
      }
      string cols = "";
      for (int x = 0; x < w; x += 32) cols += x + ":" + col[x] + " ";
      string rows = "";
      for (int y = 0; y < h; y += 24) rows += y + ":" + row[y] + " ";
      Console.WriteLine("cols " + cols);
      Console.WriteLine("rows " + rows);

      Marshal.Copy(px, 0, data.Scan0, px.Length);
      bmp.UnlockBits(data);
      bmp.Save(dest, ImageFormat.Png);
      Console.WriteLine("kept " + kept);
      Console.WriteLine("bbox " + minX + "," + minY + " " + maxX + "," + maxY);
      Console.WriteLine("size " + w + "x" + h);
    }
  }

  static bool IsVoid(byte[] px, int stride, int x, int y) {
    int o = y * stride + x * 4;
    int b = px[o];
    int g = px[o + 1];
    int r = px[o + 2];
    int max = Math.Max(r, Math.Max(g, b));
    if (max > 46) return false;
    if (g > r + 6 && g > 16) return false;
    if (r > 22 && g > 12 && b > 6) return false;
    return true;
  }
}
