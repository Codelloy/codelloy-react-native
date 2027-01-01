// Only for Swift Package Manager: Xcode does not give Codelloy.mm the generated header of the Swift target there.
// The @objc declarations of CodelloyImpl.swift, as the compiler writes them. scripts/compat-app.sh compares the two.
#import <Foundation/Foundation.h>

@interface CodelloyImpl : NSObject
- (nonnull instancetype)initWithEmit:(void (^ _Nonnull)(NSDictionary<NSString *, id> * _Nonnull))emit;
- (void)configureWithKey:(NSString * _Nonnull)key clipboard:(BOOL)clipboard signalMatching:(BOOL)signalMatching autoMatch:(BOOL)autoMatch minConfidence:(NSString * _Nonnull)minConfidence debug:(BOOL)debug baseUrl:(NSString * _Nullable)baseUrl wrapper:(NSString * _Nonnull)wrapper;
- (void)matchWithResolve:(void (^ _Nonnull)(id _Nullable))resolve reject:(void (^ _Nonnull)(NSString * _Nonnull, NSString * _Nonnull))reject;
- (NSDictionary<NSString *, id> * _Nullable)pendingLink;
- (BOOL)handleLink:(NSString * _Nonnull)url;
- (BOOL)handleInitialLink:(NSString * _Nonnull)url;
- (void)linkSearchDone;
@property (nonatomic, readonly, copy) NSString * _Nonnull installId;
- (BOOL)resetForTesting;
- (void)startObserving;
- (void)stopObserving;
@end
